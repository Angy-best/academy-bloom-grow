import { useId } from 'react';
import logo from '@/assets/certificate-logo-cropped.png.asset.json';
import type { CertificateData } from './certificate';
import { credentialPng } from './credential-export';
import type { BadgeKind } from '@/lib/credential-rules';

function titleRows(title: string) {
 const rows: string[] = []; let row = '';
 for (const word of title.split(/\s+/)) {
  if (row && `${row} ${word}`.length > 27) { rows.push(row); row = word; }
  else row += `${row ? ' ' : ''}${word}`;
 }
 if (row) rows.push(row);
 return rows;
}
export function BadgeArtwork({ certificate: c, logoUrl = logo.url, kind = 'expert' }: { certificate: CertificateData; logoUrl?: string; kind?: BadgeKind }) {
 const id = useId().replaceAll(':', '');
 const rows = titleRows(c.certification);
 const step = Math.min(30, 115 / rows.length);
 if (kind === 'honour') return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 660" className="credential-badge" role="img" aria-label={`SCA Badge of Honour awarded to ${c.holder_name} for ${c.certification}`}>
  <defs><linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--certificate-honour-highlight)"/><stop offset="0.5" stopColor="var(--certificate-honour)"/><stop offset="1" stopColor="var(--certificate-honour-edge)"/></linearGradient></defs>
  <path d="M300 24L560 174V476L300 626L40 476V174Z" fill={`url(#${id}-gold)`} stroke="var(--certificate-ink)" strokeWidth="8" strokeLinejoin="round"/>
  <path d="M300 43L543 184V466L300 607L57 466V184Z" fill="none" stroke="var(--certificate-honour-highlight)" strokeWidth="3"/>
  <image href={logoUrl} x="257" y="68" width="86" height="86"/>
  <g textAnchor="middle" fontFamily="var(--font-certificate-sans)" fill="var(--certificate-ink)">
   <text x="300" y="185" fontSize="19" fontWeight="600">SIGNAL CONNECT AFRICA</text>
   <text x="300" y="231" fontSize="24" fontWeight="600">SCA BADGE</text>
   <text x="300" y="277" fontSize="40" fontWeight="600">OF HONOUR</text>
   <path d="M175 300H425" stroke="var(--certificate-ink)" strokeWidth="2"/>
   {rows.map((row,i)=><text key={i} x="300" y={335+i*Math.min(step,25)} fontSize={Math.min(23,650/Math.max(row.length,1))} fontWeight="600">{row}</text>)}
   <text x="300" y="442" fontSize={Math.min(25,750/Math.max(c.holder_name.length,1))} fontWeight="600">{c.holder_name}</text>
   <text x="300" y="478" fontSize="16" fontWeight="600">EXCELLENCE DISTINCTION</text>
   <path d="M278 513L294 529L326 495" fill="none" stroke="var(--certificate-ink)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
  </g>
 </svg>;
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 660" className="credential-badge" role="img" aria-label={`${c.certification} badge awarded to ${c.holder_name}`}>
  <defs><linearGradient id={`${id}-ribbon`}><stop stopColor="var(--certificate-ink)"/><stop offset="1" stopColor="var(--certificate-gold)"/></linearGradient></defs>
  <path d="M300 24L560 174V476L300 626L40 476V174Z" fill="var(--certificate-ink)" stroke="var(--certificate-gold)" strokeWidth="8" strokeLinejoin="round"/>
  <path d="M300 43L543 184V466L300 607L57 466V184Z" fill="none" stroke="var(--certificate-light)" strokeWidth="1.5"/>
  <image href={logoUrl} x="257" y="88" width="86" height="86"/>
  <g textAnchor="middle" fontFamily="var(--font-certificate-sans)">
   <text x="300" y="208" fontSize="17" fontWeight="600" fill="var(--certificate-gold)">SIGNAL CONNECT AFRICA</text>
   {rows.map((row, i) => <text key={i} x="300" y={270 + i * step} fontSize={Math.min(26, step, 650 / Math.max(row.length, 1))} fontWeight="600" fill="var(--certificate-light)">{row}</text>)}
   <text x="300" y="423" fontSize="56" fontWeight="800" fill="var(--certificate-light)">EXPERT</text>
   <text x="300" y="465" fontSize="17" fill="var(--certificate-gold)">CERTIFIED</text>
   <path d="M281 506L296 522L327 489" fill="none" stroke="var(--certificate-gold)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
  </g>
  <path d="M40 437L300 587L560 437V476L300 626L40 476Z" fill={`url(#${id}-ribbon)`}/>
 </svg>;
}
export function badgePng(c: CertificateData, kind: BadgeKind = 'expert') {
 return credentialPng(logoUrl => <BadgeArtwork certificate={c} logoUrl={logoUrl} kind={kind}/>, 1200, 1320);
}