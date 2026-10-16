import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

const event = z.object({ data: z.object({ id: z.union([z.number(), z.string()]).optional(), tx_ref: z.string().max(80).optional() }).passthrough() }).passthrough();

export const Route = createFileRoute('/api/public/flutterwave-webhook')({
  server: { handlers: { POST: async ({ request }) => {
    const { verifyTransaction, webhookMode } = await import('@/lib/flutterwave.server');
    const raw = await request.text();
    const mode = webhookMode(request.headers, raw);
    if (!mode) return new Response('Invalid signature', { status: 401 });
    let body: unknown;
    try { body = JSON.parse(raw || '{}'); } catch { return new Response('Invalid payload', {status:400}); }
    const parsed = event.safeParse(body);
    const txRef = parsed.success ? parsed.data.data.tx_ref : undefined;
    if (!txRef || !/^SCA-[0-9a-f-]{36}$/.test(txRef)) return new Response('ignored');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: pay } = await supabaseAdmin.from('payments').select('status,amount_ngn,currency,mode').eq('tx_ref', txRef).maybeSingle();
    if (!pay || pay.mode !== mode || pay.status !== 'pending') return new Response('ok');
    const id = parsed.success && parsed.data.data.id != null ? String(parsed.data.data.id) : null;
    // Never trust the payload; confirm directly with Flutterwave.
    const v = await verifyTransaction(mode, { txRef, amount: pay.amount_ngn, currency: pay.currency }, id);
    if (!v || v.outcome === 'pending') return new Response('ok');
    const { error } = await supabaseAdmin.rpc('settle_flutterwave_payment', { target_tx_ref: txRef, outcome: v.outcome, verified_amount: v.amount, verified_currency: v.currency, transaction_id: v.transactionId as string });
    if (error) { console.error('webhook settle failed', error.message); return new Response('retry', { status: 500 }); }
    return new Response('ok');
  } } },
});