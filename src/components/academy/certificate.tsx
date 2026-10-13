import logo from '@/assets/certificate-logo-cropped.png.asset.json';
import { certificateStyle } from '@/lib/free-course-rules';
import { ProfessionalArtwork } from './professional-certificate';
import { credentialPng, saveCredential } from './credential-export';
export type CertificateData = { certificate_id: string; holder_name: string; certification: string; issued_at: string; status: string; image_url: string | null; exam_score?: number | null };
export function verificationLink(c: CertificateData, origin: string) { return `${origin}/?certificate=${encodeURIComponent(c.certificate_id)}`; }
function lines(text: string, limit: number) {
 const result: string[] = []; let current = '';
 for (const word of text.split(/\s+/)) { if (current && (current + ' ' + word).length > limit) { result.push(current); current = word; } else current += (current ? ' ' : '') + word; }
 if (current) result.push(current); return result;
}
function CertificateArtwork({ certificate: c, logoUrl = logo.url }: { certificate: CertificateData; logoUrl?: string }) {
 if (certificateStyle(c.certificate_id) === 'professional') return <ProfessionalArtwork certificate={c} logoUrl={logoUrl}/>;
 const titleLines = lines(c.certification, 52);
 const nameSize = Math.min(60, 1750 / Math.max(c.holder_name.length, 1));
 const date = new Date(c.issued_at + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 840" role="img" aria-label={`${c.certification} certificate awarded to ${c.holder_name}`} className="certificate-artwork">
  <rect width="1200" height="840" fill="var(--certificate-canvas)"/>
  <rect x="16" y="16" width="1168" height="808" fill="none" stroke="var(--certificate-ink)" strokeWidth="10"/>
  <rect x="35" y="35" width="1130" height="770" fill="none" stroke="var(--certificate-gold)" strokeWidth="2"/>
  <path d="M35 190H1165" stroke="var(--certificate-gold)" strokeWidth="3"/>
  <image href={logoUrl} x="551" y="56" width="98" height="78"/>
  <g textAnchor="middle" fontFamily="var(--font-certificate-sans)" fill="var(--certificate-text)">
   <text x="600" y="167" fontSize="24" fontWeight="600" fill="var(--certificate-ink)">SIGNAL CONNECT AFRICA ACADEMY</text>
   <text x="600" y="252" fontFamily="var(--font-certificate-display)" fontWeight="600" fontSize="48" fill="var(--certificate-ink)">Certificate of Completion</text>
   <text x="600" y="295" fontSize="14">THIS CERTIFIES THAT</text>
   <text x="600" y="372" fontFamily="var(--font-certificate-display)" fontSize={nameSize} fontWeight="600" fill="var(--certificate-ink)">{c.holder_name}</text>
   <line x1="240" y1="401" x2="960" y2="401" stroke="var(--certificate-rule)"/>
   <text x="600" y="442" fontSize="15">has successfully completed the course and passed the final examination in</text>
   {titleLines.map((line, i) => <text key={i} x="600" y={507 + i * Math.min(38, 90 / titleLines.length)} fontSize={Math.min(33, 1800 / Math.max(line.length, 1), 90 / titleLines.length)} fontFamily="var(--font-certificate-display)" fontWeight="600" fill="var(--certificate-ink)">{line}</text>)}
   <line x1="96" y1="608" x2="1104" y2="608" stroke="var(--certificate-rule)"/>
   <text x="252" y="645" fontSize="11">DATE ISSUED</text><text x="252" y="676" fontSize="17" fontWeight="600">{date}</text>
   <text x="600" y="645" fontSize="11">FINAL EXAMINATION SCORE</text><text x="600" y="676" fontSize="19" fontWeight="600">{c.exam_score == null ? '—' : `${c.exam_score}%`}</text>
   <text x="948" y="645" fontSize="11">ISSUING AUTHORITY</text><text x="948" y="676" fontSize="17" fontWeight="600">Signal Connect Africa</text>
   <text x="600" y="733" fontSize="11">CERTIFICATE ID</text><text x="600" y="764" fontSize="16" fontWeight="600">{c.certificate_id}</text>
  </g>
 </svg>;
}
export function CertificatePreview({ certificate }: { certificate: CertificateData }) {
 if (certificate.image_url) return <img className="w-full" src={certificate.image_url} alt={`${certificate.certification} certificate awarded to ${certificate.holder_name}`} />;
 return <CertificateArtwork certificate={certificate} />;
}
export async function certificatePng(c: CertificateData) {
 if (c.image_url) {
  const response = await fetch(c.image_url);
  if (!response.ok) throw new Error('Unable to download certificate.');
  return response.blob();
 }
 return credentialPng(logoUrl => <CertificateArtwork certificate={c} logoUrl={logoUrl}/>);
}
export async function downloadCertificate(c: CertificateData) {
 saveCredential(await certificatePng(c), c.certificate_id + '.png');
}
