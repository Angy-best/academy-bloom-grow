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
 const nameRows = wrap(c.holder_name, 36);
 const titleRows = wrap(c.certification, 48);
 const date = new Date(`${c.issued_at}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
 const nameStep = Math.min(55, 86 / Math.max(nameRows.length, 1));
 const titleStep = Math.min(40, 100 / Math.max(titleRows.length, 1));
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 840" role="img" aria-label={`${c.certification} certificate awarded to ${c.holder_name}`} className="certificate-artwork">
  <defs>
   <linearGradient id={`${id}-wave`}><stop stopColor="var(--certificate-ink)"/><stop offset="0.5" stopColor="var(--certificate-wave)"/><stop offset="1" stopColor="var(--certificate-wave-end)"/></linearGradient>
   <path id={`${id}-scroll`} d="M0 10C5 10 6 0 13 0C22 0 23 15 15 15C10 15 10 7 15 7M13 0C24 0 26 20 36 20C46 20 48 0 59 0M59 0C50 0 49 15 57 15C62 15 62 7 57 7M36 20C27 12 27 6 36 2C45 6 45 12 36 20M36 2V-3M59 0C66 0 67 10 72 10" />
  </defs>
  <rect width="1200" height="840" fill="var(--certificate-professional-canvas)"/>
  <rect x="10" y="10" width="1180" height="820" fill="none" stroke="var(--certificate-ink)" strokeWidth="10"/>
  <rect x="23" y="23" width="1154" height="794" fill="none" stroke="var(--certificate-gold)" strokeWidth="1.5"/>
  <g fill="none" stroke="var(--certificate-ink)" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d="M60 39H42Q29 39 29 60 M1140 39H1158Q1171 39 1171 60 M1171 780Q1171 801 1158 801H1140 M60 801H42Q29 801 29 780"/>
   {Array.from({length:15},(_,i)=><g key={`horizontal-${i}`}><use href={`#${id}-scroll`} transform={`translate(${60+i*72} 29)`}/><use href={`#${id}-scroll`} transform={`translate(${1140-i*72} 811) rotate(180)`}/></g>)}
   {Array.from({length:10},(_,i)=><g key={`vertical-${i}`}><use href={`#${id}-scroll`} transform={`translate(29 ${780-i*72}) rotate(-90)`}/><use href={`#${id}-scroll`} transform={`translate(1171 ${60+i*72}) rotate(90)`}/></g>)}
  </g>
  <rect x="62" y="62" width="1076" height="716" fill="none" stroke={`url(#${id}-wave)`} strokeWidth="2"/>
   <g fill="none" stroke={`url(#${id}-wave)`} strokeWidth="1.3">
    {[0,1].map(side=><g key={side}>{Array.from({length:27},(_,i)=><path key={i} d={`M${62+i*1076/27} ${side?778:62} q${1076/108} ${side?7:-7} ${1076/54} 0 t${1076/54} 0`}/>)}</g>)}
    {[0,1].map(side=><g key={side}>{Array.from({length:18},(_,i)=><path key={i} d={`M${side?1138:62} ${62+i*716/18} q${side?7:-7} ${716/72} 0 ${716/36} t0 ${716/36}`}/>)}</g>)}
   </g>
   <g fill="none" stroke="var(--certificate-ink)" strokeWidth="1.2">
   {[0,1,2,3].map(i=><path key={i} transform={i===0?'translate(64 64)':i===1?'translate(1136 64) rotate(90)':i===2?'translate(1136 776) rotate(180)':'translate(64 776) rotate(270)'} d="M0 42V0H42M7 32V7H32M14 23C14 14 23 14 23 23C23 30 14 30 14 23Z"/>)}
  </g>
  <path d="M130 201H222V292L176 263L130 292Z" fill="var(--certificate-badge)"/>
  <polygon points={Array.from({length:96},(_,i)=>{const a=i*Math.PI/48;const r=i%2?73:77;return `${176+Math.cos(a)*r},${170+Math.sin(a)*r}`;}).join(' ')} fill="var(--certificate-badge)"/>
  <circle cx="176" cy="170" r="66" fill="none" stroke="var(--certificate-gold)" strokeWidth="3"/>
  <circle cx="176" cy="170" r="59" fill="none" stroke="var(--certificate-gold)" strokeWidth="1"/>
  <g textAnchor="middle" fontFamily="var(--font-certificate-sans)" fill="var(--certificate-gold)" fontWeight="600"><text x="176" y="167" fontSize="28">SCA</text><text x="176" y="191" fontSize="12">CERTIFIED</text></g>
   <image href={logoUrl} x="560" y="85" width="80" height="80"/>
   <text x="600" y="201" textAnchor="middle" fontFamily="var(--font-certificate-sans)" fill="var(--certificate-ink)" fontSize="22" fontWeight="600">SIGNAL CONNECT AFRICA ACADEMY</text>
   <path d="M315 234H377V293H315L335 263Z M885 234H823V293H885L865 263Z" fill="var(--certificate-ink)"/>
  <path d="M360 279L377 293V279 M840 279L823 293V279" fill="var(--certificate-text)"/>
  <rect x="360" y="218" width="480" height="62" fill="var(--certificate-ink)"/>
  <text x="600" y="260" textAnchor="middle" fontFamily="var(--font-certificate-sans)" fill="var(--certificate-light)" fontSize="33">CERTIFICATE</text>
  <g fontFamily="var(--font-certificate-sans)" textAnchor="middle" fill="var(--certificate-text)">
   <text x="600" y="317" fontSize="17">OF PROFESSIONAL CERTIFICATION</text>
   <text x="600" y="355" fontSize="12">THIS CERTIFICATE IS AWARDED TO</text>
    {nameRows.map((row,i)=><text key={i} x="600" y={432-(nameRows.length-1)*nameStep/2+i*nameStep} fontFamily="var(--font-certificate-display)" fontWeight="600" fontSize={Math.min(56,nameStep+6,2300/Math.max(row.length,1))} fill="var(--certificate-ink)">{row}</text>)}
    <line x1="300" y1="477" x2="900" y2="477" stroke="var(--certificate-rule)"/>
   <text x="600" y="505" fontSize="13">For successfully completing the requirements and demonstrating</text>
   <text x="600" y="531" fontSize="13">the professional competencies necessary to earn the</text>
    {titleRows.map((row,i)=><text key={i} x="600" y={600-(titleRows.length-1)*titleStep/2+i*titleStep} fontFamily="var(--font-certificate-display)" fontSize={Math.min(30,titleStep,2100/Math.max(row.length,1))} fontWeight="600" fill="var(--certificate-ink)">{row}</text>)}
    <text x="600" y="653" fontSize="12">Issued by Signal Connect Africa Academy</text>
    <line x1="210" y1="677" x2="990" y2="677" stroke="var(--certificate-rule)"/>
    <text x="365" y="704" fontSize="10">DATE ISSUED</text>
    <text x="365" y="733" fontSize="16" fontWeight="600" fill="var(--certificate-ink)">{date}</text>
    <text x="825" y="704" fontSize="10">CERTIFICATE ID</text>
    <text x="825" y="733" fontSize={Math.min(15,360/Math.max(c.certificate_id.length,1)*1.65)} fontWeight="600" fill="var(--certificate-ink)">{c.certificate_id}</text>
   <text x="600" y="756" fontSize="9">Verify this credential using its unique Certificate ID at Signal Connect Africa Academy.</text>
  </g>
 </svg>;
}