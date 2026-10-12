import { useId } from 'react';
import type { CertificateData } from './certificate';

function wrap(text: string, limit: number) {
 const rows: string[] = []; let row = '';
 for (const word of text.split(/\s+/)) {
  if (row && `${row} ${word}`.length > limit) { rows.push(row); row = word; }
  else row += `${row ? ' ' : ''}${word}`;
 }
 if (row) rows.push(row);
 return rows;
}

/** Vector artwork is shared by the live preview and personalized PNG export. */
export function ProfessionalArtwork({ certificate: c, logoUrl }: { certificate: CertificateData; logoUrl: string }) {
 const id = useId().replaceAll(':', '');
 const nameRows = wrap(c.holder_name, 38);
 const titleRows = wrap(c.certification, 48);
 const date = new Date(`${c.issued_at}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
 const nameStep = Math.min(48, 84 / Math.max(nameRows.length, 1));
 const titleStep = Math.min(34, 94 / Math.max(titleRows.length, 1));
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 840" role="img" aria-label={`${c.certification} certificate awarded to ${c.holder_name}`} className="certificate-artwork">
  <defs>
   <path id={`${id}-scroll`} d="M0 10C5 10 6 0 13 0C22 0 23 15 15 15C10 15 10 7 15 7M13 0C24 0 26 20 36 20C46 20 48 0 59 0M59 0C50 0 49 15 57 15C62 15 62 7 57 7M36 20C27 12 27 6 36 2C45 6 45 12 36 20M36 2V-3M59 0C66 0 67 10 72 10" />
  </defs>
  <rect width="1200" height="840" fill="var(--certificate-professional-canvas)"/>
  <rect x="10" y="10" width="1180" height="820" fill="none" stroke="var(--certificate-ink)" strokeWidth="10"/>
  <rect x="23" y="23" width="1154" height="794" fill="none" stroke="var(--certificate-gold)" strokeWidth="1.5"/>
  <g fill="none" stroke="var(--certificate-ink)" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
   {Array.from({length:15},(_,i)=><g key={`horizontal-${i}`}><use href={`#${id}-scroll`} transform={`translate(${60+i*72} 29)`}/><use href={`#${id}-scroll`} transform={`translate(${1140-i*72} 811) rotate(180)`}/></g>)}
   {Array.from({length:10},(_,i)=><g key={`vertical-${i}`}><use href={`#${id}-scroll`} transform={`translate(29 ${780-i*72}) rotate(-90)`}/><use href={`#${id}-scroll`} transform={`translate(1171 ${60+i*72}) rotate(90)`}/></g>)}
  </g>
  <rect x="57" y="57" width="1086" height="726" rx="15" fill="none" stroke="var(--certificate-gold)" strokeWidth="1.3"/>
  <g fill="none" stroke="var(--certificate-ink)" strokeWidth="1.2">
   {[0,1,2,3].map(i=><path key={i} transform={i===0?'translate(64 64)':i===1?'translate(1136 64) rotate(90)':i===2?'translate(1136 776) rotate(180)':'translate(64 776) rotate(270)'} d="M0 42V0H42M7 32V7H32M14 23C14 14 23 14 23 23C23 30 14 30 14 23Z"/>)}
  </g>
  <path d="M123 199H213V289L168 264L123 289Z" fill="var(--certificate-badge)"/>
  <circle cx="168" cy="169" r="69" fill="var(--certificate-badge)" stroke="var(--certificate-gold)" strokeWidth="3"/>
  <circle cx="168" cy="169" r="59" fill="none" stroke="var(--certificate-gold)" strokeWidth="1.4"/>
  <g textAnchor="middle" fontFamily="Arial, sans-serif" fill="var(--certificate-gold)"><text x="168" y="164" fontSize="27" fontWeight="700">SCA</text><text x="168" y="190" fontSize="16" fontWeight="700">CERTIFIED</text></g>
  <image href={logoUrl} x="337" y="96" width="84" height="84"/>
  <g fontFamily="Arial, sans-serif" fill="var(--certificate-ink)"><text x="445" y="127" fontSize="30" fontWeight="700">SIGNAL CONNECT AFRICA</text><text x="445" y="158" fontSize="19">ACADEMY</text></g>
  <path d="M300 221H348V270H300L316 245Z M1050 221H1002V270H1050L1034 245Z" fill="var(--certificate-ink)"/>
  <rect x="331" y="207" width="689" height="58" fill="var(--certificate-ink)"/>
  <text x="675" y="246" textAnchor="middle" fontFamily="Arial, sans-serif" fill="var(--certificate-light)" fontSize="30">CERTIFICATE OF</text>
  <g fontFamily="Arial, sans-serif" textAnchor="middle" fill="var(--certificate-text)">
   <text x="675" y="300" fontSize="26" fill="var(--certificate-ink)">PROFESSIONAL CERTIFICATION</text>
   <text x="600" y="347" fontSize="17">This is to certify that</text>
   {nameRows.map((row,i)=><text key={i} x="600" y={395+i*nameStep} fontSize={Math.min(49,nameStep+4,1850/Math.max(row.length,1))} fill="var(--certificate-ink)">{row}</text>)}
   <line x1="255" y1="456" x2="945" y2="456" stroke="var(--certificate-rule)"/>
   <text x="600" y="487" fontSize="17">has successfully completed the requirements and demonstrated</text>
   <text x="600" y="514" fontSize="17">the competencies necessary to earn the</text>
   {titleRows.map((row,i)=><text key={i} x="600" y={559+i*titleStep} fontSize={Math.min(28,titleStep,1860/Math.max(row.length,1))} fontWeight="700" fill="var(--certificate-ink)">{row}</text>)}
   <text x="600" y="670" fontSize="17">Issuing Organization: Signal Connect Africa</text>
   <text x="600" y="699" fontSize="15">Certificate ID: {c.certificate_id}</text>
   <text x="600" y="725" fontSize="15">Date Issued: {date}</text>
   <text x="600" y="751" fontSize="9.5">THIS CERTIFICATE IS ISSUED BY SIGNAL CONNECT AFRICA. THIS CREDENTIAL CAN BE VERIFIED USING ITS UNIQUE</text>
   <text x="600" y="765" fontSize="9.5">CERTIFICATE ID THROUGH THE SIGNAL CONNECT AFRICA ACADEMY WEBSITE.</text>
  </g>
 </svg>;
}