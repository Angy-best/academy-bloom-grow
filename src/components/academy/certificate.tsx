import { useEffect, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import logo from '@/assets/signal-logo.png.asset.json';
import { certificateStyle } from '@/lib/free-course-rules';
export type CertificateData = { certificate_id: string; holder_name: string; certification: string; issued_at: string; status: string; image_url: string | null; exam_score?: number | null };
export function verificationLink(c: CertificateData, origin: string) { return `${origin}/?certificate=${encodeURIComponent(c.certificate_id)}`; }
function lines(text: string, limit: number) {
 const result: string[] = []; let current = '';
 for (const word of text.split(/\s+/)) { if (current && (current + ' ' + word).length > limit) { result.push(current); current = word; } else current += (current ? ' ' : '') + word; }
 if (current) result.push(current); return result;
}
function CertificateArtwork({ certificate: c, origin = '', logoUrl = logo.url }: { certificate: CertificateData; origin?: string; logoUrl?: string }) {
 if (certificateStyle(c.certificate_id) === 'professional') return <ProfessionalArtwork certificate={c} logoUrl={logoUrl}/>;
 const nameLines = lines(c.holder_name, 39), titleLines = lines(c.certification, 49);
 const nameSize = Math.max(25, Math.min(52, 1100 / Math.max(...nameLines.map(l => l.length), 1)));
 const date = new Date(c.issued_at + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 840" role="img" aria-label={`${c.certification} certificate awarded to ${c.holder_name}`} className="certificate-artwork">
  <rect width="1200" height="840" fill="var(--certificate-ink)" /><rect x="16" y="16" width="1168" height="808" fill="var(--certificate-canvas)" />
  <rect x="16" y="16" width="1168" height="172" fill="var(--certificate-ink)" /><rect x="16" y="180" width="1168" height="8" fill="var(--certificate-gold)" />
  <image href={logoUrl} x="76" y="38" width="112" height="112"/>
  <g transform="translate(135 0)" fill="var(--certificate-light)" fontFamily="Arial, sans-serif"><text x="76" y="82" fontSize="29" fontWeight="700">SIGNAL CONNECT</text><text x="76" y="121" fontSize="29" fontWeight="700">AFRICA ACADEMY</text><text x="76" y="153" fontSize="13">LEARNING. OPPORTUNITY. IMPACT.</text></g>
  <circle cx="1050" cy="188" r="76" fill="var(--certificate-canvas)" stroke="var(--certificate-gold)" strokeWidth="5" /><circle cx="1050" cy="188" r="63" fill="none" stroke="var(--certificate-ink)" />
  <g textAnchor="middle" fill="var(--certificate-ink)" fontFamily="Arial, sans-serif"><text x="1050" y="159" fontSize="11" fontWeight="700">SIGNAL CONNECT AFRICA</text><path d="m1050 170 7 13 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z" fill="var(--certificate-gold)" stroke="var(--certificate-ink)" /><text x="1050" y="231" fontSize="12" fontWeight="700">CERTIFIED</text></g>
  <g fontFamily="Arial, sans-serif" fill="var(--certificate-text)"><text x="76" y="259" fontSize="16" fill="var(--certificate-ink)">PROFESSIONAL COURSE CERTIFICATE</text><text x="76" y="305" fontSize="18">This certifies that</text>
   {nameLines.map((l, i) => <text key={i} x="76" y={355 + i * 50} fontSize={nameSize} fontWeight="700">{l}</text>)}
   <text x="76" y={374 + nameLines.length * 50} fontSize="17">has successfully completed the course and passed the final examination in</text>
   {titleLines.map((l, i) => <text key={i} x="76" y={417 + nameLines.length * 50 + i * 38} fontSize={Math.min(31, 1600 / Math.max(l.length, 1))} fontWeight="700" fill="var(--certificate-ink)">{l}</text>)}
   <line x1="76" y1="615" x2="1124" y2="615" stroke="var(--certificate-rule)" />
   <text x="76" y="649" fontSize="12">DATE ISSUED</text><text x="76" y="677" fontSize="18" fontWeight="700">{date}</text>
   <text x="360" y="649" fontSize="12">FINAL EXAMINATION SCORE</text><text x="360" y="677" fontSize="18" fontWeight="700">{c.exam_score == null ? '—' : `${c.exam_score}%`}</text>
   <text x="758" y="649" fontSize="12">ISSUING AUTHORITY</text><text x="758" y="677" fontSize="18" fontWeight="700">Academy Certification Office</text>
   <text x="76" y="731" fontSize="12">CERTIFICATE NUMBER</text><text x="76" y="754" fontSize="15">{c.certificate_id}</text>
   <text x="76" y="789" fontSize="12" fill="var(--certificate-ink)">{origin ? verificationLink(c, origin) : 'Verify at the Academy website using this certificate number.'}</text>
  </g>
 </svg>;
}
function ProfessionalArtwork({certificate:c,logoUrl}:{certificate:CertificateData;logoUrl:string}) {
 const names=lines(c.holder_name,36).slice(0,3), titles=lines(c.certification,48).slice(0,3);
 const date=new Date(c.issued_at+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 840" role="img" aria-label={`${c.certification} certificate awarded to ${c.holder_name}`} className="certificate-artwork">
  <rect width="1200" height="840" fill="var(--certificate-professional-canvas)"/>
  <rect x="18" y="18" width="1164" height="804" fill="none" stroke="var(--certificate-ink)" strokeWidth="8"/>
  <rect x="34" y="34" width="1132" height="772" fill="none" stroke="var(--certificate-gold)" strokeWidth="2"/>
  <path d="M92 160H202V268L147 234L92 268Z" fill="var(--certificate-badge)"/>
  <circle cx="147" cy="137" r="77" fill="var(--certificate-badge)" stroke="var(--certificate-gold)" strokeWidth="3"/>
  <circle cx="147" cy="137" r="66" fill="none" stroke="var(--certificate-gold)" strokeWidth="2"/>
  <g fontFamily="Arial, sans-serif" textAnchor="middle" fill="var(--certificate-gold)" fontWeight="700"><text x="147" y="133" fontSize="24">SCA</text><text x="147" y="157" fontSize="17">CERTIFIED</text></g>
  <image href={logoUrl} x="1030" y="65" width="88" height="88"/>
  <g fontFamily="Arial, sans-serif" textAnchor="middle" fill="var(--certificate-ink)"><text x="675" y="106" fontSize="34" fontWeight="700">SIGNAL CONNECT AFRICA</text><text x="675" y="137" fontSize="15">ACADEMY</text>
  <text x="675" y="211" fontSize="27" fontWeight="700">CERTIFICATE OF</text><text x="675" y="250" fontSize="29" fontWeight="700">PROFESSIONAL CERTIFICATION</text></g>
  <line x1="290" y1="274" x2="1070" y2="274" stroke="var(--certificate-gold)" strokeWidth="3"/>
  <g fontFamily="Arial, sans-serif" textAnchor="middle" fill="var(--certificate-text)"><text x="600" y="315" fontSize="19">This is to certify that</text>
  {names.map((name,i)=><text key={i} x="600" y={365+i*38} fontSize={Math.min(43,1550/Math.max(name.length,1))} fontWeight="700" fill="var(--certificate-ink)">{name}</text>)}
  <text x="600" y={365+names.length*38+20} fontSize="17">has successfully completed the requirements and demonstrated</text><text x="600" y={365+names.length*38+47} fontSize="17">the competencies necessary to earn the</text>
  {titles.map((title,i)=><text key={i} x="600" y={365+names.length*38+94+i*30} fontSize={Math.min(29,1550/Math.max(title.length,1))} fontWeight="700" fill="var(--certificate-ink)">{title}</text>)}
  <text x="600" y="653" fontSize="18">Issuing Organization: Signal Connect Africa</text><text x="600" y="686" fontSize="17">Certificate ID: {c.certificate_id}</text><text x="600" y="719" fontSize="17">Date Issued: {date}</text>
  <line x1="90" y1="748" x2="1110" y2="748" stroke="var(--certificate-rule)"/>
  <text x="600" y="773" fontSize="11">THIS CERTIFICATE IS ISSUED BY SIGNAL CONNECT AFRICA. THIS CREDENTIAL CAN BE VERIFIED USING ITS UNIQUE</text><text x="600" y="792" fontSize="11">CERTIFICATE ID THROUGH THE SIGNAL CONNECT AFRICA ACADEMY WEBSITE.</text></g>
 </svg>;
}
export function CertificatePreview({ certificate }: { certificate: CertificateData }) {
 const [origin, setOrigin] = useState(''); useEffect(() => setOrigin(window.location.origin), []);
 if (certificate.image_url) return <img className="w-full" src={certificate.image_url} alt={`${certificate.certification} certificate awarded to ${certificate.holder_name}`} />;
 return <CertificateArtwork certificate={certificate} origin={origin} />;
}
export async function downloadCertificate(c: CertificateData) {
 if (c.image_url) { const response = await fetch(c.image_url); if (!response.ok) throw new Error('Unable to download certificate'); saveBlob(await response.blob(), c.certificate_id + '.png'); return; }
 const response = await fetch(logo.url); if (!response.ok) throw new Error('Unable to load certificate logo.');
 const logoUrl = await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Unable to load logo.'));void response.blob().then(blob=>reader.readAsDataURL(blob)).catch(reject);});
 let svg = renderToStaticMarkup(<CertificateArtwork certificate={c} origin={window.location.origin} logoUrl={logoUrl} />);
 const root = getComputedStyle(document.documentElement);
 for (const token of ['ink','canvas','gold','light','text','rule','badge','professional-canvas']) svg = svg.replaceAll(`var(--certificate-${token})`, root.getPropertyValue(`--certificate-${token}`).trim());
 const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
 try {
  const image = new Image(); image.src = url; await image.decode();
  const canvas = document.createElement('canvas'); canvas.width = 2400; canvas.height = 1680; const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Unable to create certificate download.'); ctx.drawImage(image, 0, 0, 2400, 1680);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png')); if (!blob) throw new Error('Unable to download certificate.'); saveBlob(blob, c.certificate_id + '.png');
 } finally { URL.revokeObjectURL(url); }
}
function saveBlob(blob: Blob, filename: string) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }