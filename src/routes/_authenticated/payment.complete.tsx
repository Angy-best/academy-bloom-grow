import { createFileRoute, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { confirmCheckout } from '@/lib/payment.functions';
import { academyHead } from '@/lib/academy-queries';

export const Route = createFileRoute('/_authenticated/payment/complete')({
  validateSearch: (s: Record<string, unknown>) => ({ tx_ref: typeof s['tx_ref'] === 'string' ? s['tx_ref'] : '', transaction_id: typeof s['transaction_id'] === 'string' ? s['transaction_id'] : undefined, status: typeof s['status'] === 'string' ? s['status'] : undefined }),
  head: () => academyHead('Payment confirmation', 'Confirm your Signal Connect Africa Academy certification payment.'),
  component: CompletePayment,
});

function CompletePayment() {
  const search = Route.useSearch();
  const confirm = useServerFn(confirmCheckout);
  const qc = useQueryClient();
  const started = useRef(false);
  const [status, setStatus] = useState('checking');
  const [error, setError] = useState('');
  const [program, setProgram] = useState<string | null>(null);
  async function check() {
    setStatus('checking'); setError('');
    try {
      const r = await confirm({ data: { tx_ref: search.tx_ref, transaction_id: search.transaction_id, redirect_status: search.status } });
      setStatus(r.status); setProgram(r.program_id);
      if (r.status === 'paid') await qc.invalidateQueries();
    } catch (e) { setStatus('error'); setError(e instanceof Error ? e.message : 'Unable to confirm payment.'); }
  }
  useEffect(() => { if (!started.current) { started.current = true; void check(); } }, []);
  const titles: Record<string, string> = { checking: 'Checking payment…', paid: 'Payment successful', failed: 'Payment failed', cancelled: 'Payment cancelled', pending: 'Payment pending', error: 'Payment could not be confirmed' };
  return <main className="site-width py-16"><h1 className="text-3xl font-bold">{titles[status]}</h1><p className="mt-5 text-muted-foreground" role="status">{status === 'paid' ? 'Your certification is available in My Learning.' : status === 'pending' ? 'Payment has not been confirmed yet. Your certification will unlock only after confirmation.' : status === 'failed' || status === 'cancelled' ? 'No access was granted. You can try payment again.' : error}</p><div className="mt-8 flex flex-wrap gap-3">{status === 'paid' && <Button asChild><Link to="/dashboard" search={{ view: 'my' }}>My Learning</Link></Button>}{(status === 'pending' || status === 'error') && <Button onClick={() => void check()}>Check payment</Button>}<Button asChild variant="outline"><Link to="/dashboard" search={{ view: 'available', ...(program && status !== 'paid' ? { program } : {}) }}>Available Certifications</Link></Button></div></main>;
}