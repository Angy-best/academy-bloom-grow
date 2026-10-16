import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useNavigate } from '@tanstack/react-router';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { startCheckout } from '@/lib/payment.functions';

export function PaymentButton({ programId, label = 'Pay', className }: { programId: string; label?: string; className?: string }) {
  const checkout = useServerFn(startCheckout);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function pay() {
    setBusy(true); setError('');
    try {
      const r = await checkout({ data: { program_id: programId } });
      if (r.alreadyPaid) await navigate({ to: '/learn/$programId', params: { programId } });
      else if (r.link) window.location.assign(r.link);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to open checkout.'); setBusy(false); }
  }
  return <><Button className={className} disabled={busy} onClick={() => void pay()}>{busy ? 'Opening checkout…' : label}<ArrowUpRight /></Button>{error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}</>;
}