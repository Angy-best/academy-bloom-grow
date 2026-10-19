import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { certificationAction, type AttemptHistory } from './assessment-rules';
import { createHostedCheckout, verifyTransaction, type PaymentMode } from './flutterwave.server';

async function admin() { return (await import('@/integrations/supabase/client.server')).supabaseAdmin; }
async function currentMode(): Promise<PaymentMode> {
  const { data } = await (await admin()).rpc('current_payment_mode');
  return data === 'live' ? 'live' : 'test';
}

export const startCheckout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ program_id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: program } = await db.from('programs').select('id,title,fee_ngn,catalog_section,published,deleted_at').eq('id', data.program_id).maybeSingle();
    if (!program || !program.published || program.deleted_at || program.fee_ngn <= 0) throw new Error('This certification is not available for payment.');
    const mode = await currentMode();
    // An unused verified payment already covers the next attempt.
    const [{ data: paid }, { data: history }] = await Promise.all([
      db.from('payments').select('id').eq('user_id', context.userId).eq('program_id', program.id).eq('status', 'paid').eq('mode', mode),
      context.supabase.rpc('academy_attempt_history'),
    ]);
    const mine = ((history ?? []) as unknown as AttemptHistory[]).filter(a => a.program_id === program.id);
    const act = certificationAction(program.catalog_section === 'featured' ? 'featured' : 'paid', mine);
    if (act && (act.kind === 'passed' || act.kind === 'awaiting' || !act.ready)) throw new Error('This certification is not available to retake yet.');
    const ids = (paid ?? []).map(p => p.id);
    if (ids.length) {
      const [{ data: s }, { data: a }] = await Promise.all([db.from('assessment_sessions').select('payment_id').in('payment_id', ids), db.from('quiz_attempts').select('payment_id').in('payment_id', ids)]);
      const used = new Set([...(s ?? []), ...(a ?? [])].map(r => r.payment_id));
      if (ids.some(id => !used.has(id))) return { alreadyPaid: true as const, link: null };
    }
    const { data: profile } = await context.supabase.from('profiles').select('first_name,last_name,email,phone').eq('id', context.userId).single();
    if (!profile) throw new Error('Unable to load your account.');
    const txRef = `SCA-${crypto.randomUUID()}`;
    const { error } = await db.from('payments').insert({ user_id: context.userId, program_id: program.id, amount_ngn: program.fee_ngn, status: 'pending', tx_ref: txRef, mode, currency: 'NGN' });
    if (error) throw new Error('Unable to start payment. Please try again.');
    const origin = new URL(getRequest().url).origin;
    const link = await createHostedCheckout(mode, { txRef, amount: program.fee_ngn, redirectUrl: `${origin}/payment/complete`, email: profile.email, name: `${profile.first_name} ${profile.last_name}`, phone: profile.phone, title: program.title, programId: program.id, userId: context.userId });
    return { alreadyPaid: false as const, link };
  });

/** Confirms a checkout with Flutterwave on the server; the redirect's status is never trusted. */
export const confirmCheckout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ tx_ref: z.string().regex(/^SCA-[0-9a-f-]{36}$/), transaction_id: z.string().regex(/^\d{1,20}$/).optional(), redirect_status: z.string().max(30).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: pay } = await db.from('payments').select('id,status,amount_ngn,currency,mode,program_id,user_id').eq('tx_ref', data.tx_ref).maybeSingle();
    if (!pay || pay.user_id !== context.userId) throw new Error('Payment not found.');
    if (pay.status === 'paid') return { status: 'paid' as const, program_id: pay.program_id };
    if (pay.status === 'failed' || pay.status === 'cancelled') return { status: pay.status, program_id: pay.program_id };
    const verified = await verifyTransaction(pay.mode as PaymentMode, { txRef: data.tx_ref, amount: pay.amount_ngn, currency: pay.currency }, data.transaction_id);
    let outcome = verified?.outcome ?? 'pending';
    // Closing checkout without paying leaves no provider transaction; treat the declared cancellation as cancelled.
    if (!verified && data.redirect_status === 'cancelled') outcome = 'cancelled';
    if (outcome === 'pending') return { status: 'pending' as const, program_id: pay.program_id };
    const { data: settled, error } = await db.rpc('settle_flutterwave_payment', { target_tx_ref: data.tx_ref, outcome, verified_amount: verified?.amount ?? 0, verified_currency: verified?.currency ?? pay.currency, transaction_id: verified?.transactionId ?? '' });
    if (error) { console.error('settle failed', error.message); throw new Error('Unable to confirm payment. Please try again.'); }
    return { status: settled as 'paid' | 'failed' | 'cancelled', program_id: pay.program_id };
  });

/** On-demand reconciliation: when a learner opens My Academy, recent pending payments are verified
 *  directly with Flutterwave and settled idempotently. No cron or polling — runs only on page open. */
export const reconcilePendingPayments = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const since = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { data: pending } = await db.from('payments').select('tx_ref,amount_ngn,currency,mode')
      .eq('user_id', context.userId).eq('status', 'pending').gte('created_at', since).limit(5);
    let settled = 0;
    for (const pay of pending ?? []) {
      if (!pay.tx_ref) continue;
      const txRef = pay.tx_ref;
      const currency = pay.currency ?? 'NGN';
      try {
        const v = await verifyTransaction(pay.mode as PaymentMode, { txRef, amount: pay.amount_ngn, currency });
        if (!v || v.outcome === 'pending') continue;
        const { error } = await db.rpc('settle_flutterwave_payment', { target_tx_ref: txRef, outcome: v.outcome, verified_amount: v.amount, verified_currency: v.currency, transaction_id: v.transactionId ?? '' });
        if (error) console.error('reconcile settle failed', error.message);
        else if (v.outcome === 'paid') settled += 1;
      } catch (e) { console.error('reconcile verify failed', e instanceof Error ? e.message : e); }
    }
    return { settled };
  });