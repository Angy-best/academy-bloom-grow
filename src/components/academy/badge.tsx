import { useId } from 'react';
import logo from '@/assets/certificate-logo-cropped.png.asset.json';
import type { CertificateData } from './certificate';
import { credentialPng } from './credential-export';

function titleRows(title: string) {
 const rows: string[] = []; let row = '';
 for (const word of title.split(/\s+/)) {
  if (row && `${row} ${word}`.length > 27) { rows.push(row); row = word; }
  else row += `${row ? ' ' : ''}${word}`;
 }
 if (row) rows.push(row);
 return rows;
}
export function BadgeArtwork({ certificate: c, logoUrl = logo.url }: { certificate: CertificateData; logoUrl?: string }) {
 const id = useId().replaceAll(':', '');
 const rows = titleRows(c.certification);
 const step = Math.min(30, 115 / rows.length);
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 660" className="credential-badge" role="img" aria-label={`${c.certification} badge awarded to ${c.holder_name}`}>
  <defs><linearGradient id={`${id}-ribbon`}><stop stopColor="var(--certificate-ink)"/><stop offset="1" stopColor="var(--certificate-gold)"/></linearGradient></defs>
  <path d="M300 24L560 174V476L300 626L40 476V174Z" fill="var(--certificate-ink)" stroke="var(--certificate-gold)" strokeWidth="8" strokeLinejoin="round"/>
  <path d="M300 43L543 184V466L300 607L57 466V184Z" fill="none" stroke="var(--certificate-light)" strokeWidth="1.5"/>
  <image href={logoUrl} x="257" y="88" width="86" height="86"/>
  <g textAnchor="middle" fontFamily="var(--font-certificate-sans)">
   <text x="300" y="208" fontSize="17" fontWeight="600" fill="var(--certificate-gold)">SIGNAL CONNECT AFRICA</text>
   {rows.map((row, i) => <text key={i} x="300" y={270 + i * step} fontSize={Math.min(26, step, 650 / Math.max(row.length, 1))} fontWeight="600" fill="var(--certificate-light)">{row}</text>)}
   <text x="300" y="423" fontSize="38" fontWeight="800" fill="var(--certificate-light)">EXPERT</text>
   <text x="300" y="465" fontSize="17" fill="var(--certificate-gold)">CERTIFIED</text>
   <path d="M281 506L296 522L327 489" fill="none" stroke="var(--certificate-gold)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
  </g>
  <path d="M40 437L300 587L560 437V476L300 626L40 476Z" fill={`url(#${id}-ribbon)`}/>
 </svg>;
}
export function badgePng(c: CertificateData) {
 return credentialPng(logoUrl => <BadgeArtwork certificate={c} logoUrl={logoUrl}/>, 1200, 1320);
}