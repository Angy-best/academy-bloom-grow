import { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { certificatePng, verificationLink, type CertificateData } from './certificate';
import { badgePng } from './badge';
import { saveCredential } from './credential-export';
import type { BadgeKind } from '@/lib/credential-rules';

export function CredentialActions({ certificate: c, kind = 'certificate', compact = false, badgeKind = 'expert' }: { certificate: CertificateData; kind?: 'certificate' | 'badge'; compact?: boolean; badgeKind?: BadgeKind }) {
 const [file, setFile] = useState<File | null>(null);
 const [message, setMessage] = useState('');
 const [retry, setRetry] = useState(0);
 useEffect(() => {
  let active = true; setFile(null); setMessage('');
  const create = kind === 'badge' ? (certificate: CertificateData) => badgePng(certificate, badgeKind) : certificatePng;
  void create(c).then(blob => { if (active) setFile(new File([blob], `${c.certificate_id}${kind === 'badge' ? '-badge' : ''}.png`, { type: 'image/png' })); })
   .catch(() => { if (active) setMessage('Unable to prepare your image. Please try again.'); });
  return () => { active = false; };
 }, [c, kind, badgeKind, retry]);
 function share() {
  if (!file) return;
  const url = verificationLink(c, window.location.origin);
  if (navigator.share) {
   // Called directly from the tap: awaiting image generation here loses phone sharing permission.
   const data: ShareData = navigator.canShare?.({ files: [file] }) ? { files: [file], title: c.certification } : { title: c.certification, text: `${c.holder_name} — Signal Connect Africa`, url };
   void navigator.share(data).catch(error => {
    if (!(error instanceof DOMException && error.name === 'AbortError')) setMessage('Sharing could not open. Please try again or download the image.');
   });
  } else {
   void navigator.clipboard?.writeText(url).then(() => setMessage('Sharing is not supported by this browser. Verification link copied.')).catch(() => setMessage('Sharing is not supported by this browser. Please download the image.'));
  }
 }
 return <><Button variant="outline" size={compact ? 'icon' : 'default'} className={compact ? 'size-8 shrink-0' : undefined} title={kind === 'badge' ? 'Download badge' : 'Download'} disabled={!file} onClick={() => { if (file) saveCredential(file, file.name); }} aria-label={kind === 'badge' ? 'Download badge' : 'Download'}><Download/>{!compact && <>Download{kind === 'badge' ? ' badge' : ''}</>}</Button><Button variant="outline" size={compact ? 'icon' : 'default'} className={compact ? 'size-8 shrink-0' : undefined} title={kind === 'badge' ? 'Share badge' : 'Share'} disabled={!file} onClick={share} aria-label={kind === 'badge' ? 'Share badge' : 'Share'}><Share2/>{!compact && <>Share{kind === 'badge' ? ' badge' : ''}</>}</Button>{message && <p role="status" className="w-full text-sm text-destructive">{message}{!file && <Button variant="ghost" onClick={() => setRetry(v => v + 1)}>Try again</Button>}</p>}</>;
}