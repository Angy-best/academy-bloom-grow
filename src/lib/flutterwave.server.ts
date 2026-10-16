import { createHmac, timingSafeEqual } from 'node:crypto';

export type PaymentMode = 'test' | 'live';
export type VerifiedOutcome = 'paid' | 'failed' | 'cancelled' | 'pending';
const API = 'https://api.flutterwave.com/v3';

export function flutterwaveSecret(mode: PaymentMode) {
  const key = process.env[mode === 'live' ? 'FLUTTERWAVE_LIVE_SECRET_KEY' : 'FLUTTERWAVE_TEST_SECRET_KEY'];
  if (!key) throw new Error('Payments are temporarily unavailable.');
  return key;
}

async function call(mode: PaymentMode, path: string, init?: RequestInit) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${flutterwaveSecret(mode)}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  const body = (await res.json().catch(() => null)) as { status?: string; message?: string; data?: unknown } | null;
  return { ok: res.ok && body?.status === 'success', status: res.status, body };
}

export async function createHostedCheckout(mode: PaymentMode, input: { txRef: string; amount: number; redirectUrl: string; email: string; name: string; phone?: string | null; title: string; programId: string; userId: string }) {
  const r = await call(mode, '/payments', { method: 'POST', body: JSON.stringify({
    tx_ref: input.txRef, amount: input.amount, currency: 'NGN', redirect_url: input.redirectUrl,
    // Card listed first so it opens as the primary option; all other methods stay enabled.
    payment_options: 'card, banktransfer, ussd, account, nqr',
    customer: { email: input.email, name: input.name, phonenumber: input.phone ?? undefined },
    customizations: { title: 'Signal Connect Africa Academy', description: input.title },
    meta: { program_id: input.programId, user_id: input.userId },
  }) });
  const link = (r.body?.data as { link?: string } | undefined)?.link;
  if (!r.ok || !link) { console.error('Flutterwave checkout failed', r.status); throw new Error('Unable to open payment checkout. Please try again.'); }
  return link;
}

export type VerifiedTransaction = { outcome: VerifiedOutcome; amount: number; currency: string; txRef: string; transactionId: string | null };

/** Maps a provider transaction to our outcome. Amount, currency and reference must match before it counts as paid. */
export function classifyTransaction(data: { status?: string; amount?: number; charged_amount?: number; currency?: string; tx_ref?: string; id?: number | string } | null | undefined, expected: { txRef: string; amount: number; currency: string }): VerifiedTransaction {
  const status = String(data?.status ?? '').toLowerCase();
  const amount = Number(data?.amount ?? 0);
  const currency = String(data?.currency ?? '');
  const txRef = String(data?.tx_ref ?? '');
  const transactionId = data?.id != null ? String(data.id) : null;
  const matches = txRef === expected.txRef && currency === expected.currency && amount === expected.amount && !!transactionId && /^\d{1,20}$/.test(transactionId);
  let outcome: VerifiedOutcome = 'pending';
  if (status === 'successful') outcome = matches ? 'paid' : 'failed';
  else if (status === 'failed') outcome = 'failed';
  else if (status === 'cancelled') outcome = 'cancelled';
  return { outcome, amount, currency, txRef, transactionId };
}

export async function verifyTransaction(mode: PaymentMode, expected: { txRef: string; amount: number; currency: string }, transactionId?: string | null) {
  const path = transactionId && /^\d{1,20}$/.test(transactionId) ? `/transactions/${transactionId}/verify` : `/transactions/verify_by_reference?tx_ref=${encodeURIComponent(expected.txRef)}`;
  const r = await call(mode, path);
  if (!r.ok) { if (r.status >= 500) throw new Error('Payment verification is temporarily unavailable.'); return null; }
  return classifyTransaction(r.body?.data as Parameters<typeof classifyTransaction>[0], expected);
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Returns the mode whose webhook secret hash authenticates this request, or null. */
export function webhookMode(headers: Headers, rawBody: string): PaymentMode | null {
  const plain = headers.get('verif-hash');
  const signature = headers.get('flutterwave-signature');
  for (const mode of ['test', 'live'] as const) {
    const hash = process.env[mode === 'live' ? 'FLUTTERWAVE_LIVE_WEBHOOK_HASH' : 'FLUTTERWAVE_TEST_WEBHOOK_HASH'];
    if (!hash) continue;
    if (plain && safeEqual(plain, hash)) return mode;
    if (signature && safeEqual(signature, createHmac('sha256', hash).update(rawBody).digest('base64'))) return mode;
  }
  return null;
}