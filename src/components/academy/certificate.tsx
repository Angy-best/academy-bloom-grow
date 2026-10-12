import { useEffect, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import logo from '@/assets/signal-logo.png.asset.json';
import { certificateStyle } from '@/lib/free-course-rules';
import { ProfessionalArtwork } from './professional-certificate';
import displayFont from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff?url';
import regularFont from '@fontsource/montserrat/files/montserrat-latin-400-normal.woff?url';
import semiboldFont from '@fontsource/montserrat/files/montserrat-latin-600-normal.woff?url';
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
 for (const token of ['ink','canvas','gold','light','text','rule','badge','professional-canvas','wave','wave-end']) svg = svg.replaceAll(`var(--certificate-${token})`, root.getPropertyValue(`--certificate-${token}`).trim());
 if (certificateStyle(c.certificate_id) === 'professional') {
  await document.fonts.ready;
  const { parse } = await import('opentype.js');
  const fonts = await Promise.all([displayFont,regularFont,semiboldFont].map(async url => {
   const response = await fetch(url); if (!response.ok) throw new Error('Unable to load certificate fonts.');
   return parse(await response.arrayBuffer());
  }));
  const doc = new DOMParser().parseFromString(svg,'image/svg+xml');
  function inherited(node:Element, attribute:string):string { return node.getAttribute(attribute) ?? (node.parentElement ? inherited(node.parentElement,attribute) : ''); }
  for (const text of doc.querySelectorAll('text')) {
   const family = inherited(text,'font-family');
   const font = fonts[family.includes('display') ? 0 : inherited(text,'font-weight') === '600' ? 2 : 1];
   if (!font) throw new Error('Unable to load certificate lettering.');
   const label = text.textContent ?? '', size = Number(text.getAttribute('font-size'));
   const glyphs = Array.from(label,character => font.charToGlyph(character));
   const scale = size/font.unitsPerEm;
   const width = glyphs.reduce((sum,glyph) => sum+(glyph.advanceWidth ?? 0)*scale,0);
   let x = Number(text.getAttribute('x')) - (inherited(text,'text-anchor') === 'middle' ? width/2 : 0);
   const path = doc.createElementNS('http://www.w3.org/2000/svg','path');
   path.setAttribute('d',glyphs.map(glyph => { const data = glyph.getPath(x,Number(text.getAttribute('y')),size).toPathData(3); x+=(glyph.advanceWidth ?? 0)*scale; return data; }).join(' '));
   if (text.hasAttribute('fill')) path.setAttribute('fill',text.getAttribute('fill') ?? '');
   text.replaceWith(path);
  }
  svg = new XMLSerializer().serializeToString(doc);
 }
 const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
 try {
  const image = new Image(); image.src = url; await image.decode();
  const canvas = document.createElement('canvas'); canvas.width = 2400; canvas.height = 1680; const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Unable to create certificate download.'); ctx.drawImage(image, 0, 0, 2400, 1680);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png')); if (!blob) throw new Error('Unable to download certificate.'); saveBlob(blob, c.certificate_id + '.png');
 } finally { URL.revokeObjectURL(url); }
}
function saveBlob(blob: Blob, filename: string) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }