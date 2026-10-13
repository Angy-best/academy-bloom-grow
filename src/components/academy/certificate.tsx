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
 const titleLines = lines(c.certification, 48);
 const nameSize = Math.min(44, 1350 / Math.max(c.holder_name.length, 1));
 const date = new Date(c.issued_at + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 840" role="img" aria-label={`${c.certification} certificate awarded to ${c.holder_name}`} className="certificate-artwork">
  <rect width="1200" height="840" fill="var(--certificate-canvas)"/>
  <rect x="14" y="14" width="1172" height="812" fill="none" stroke="var(--certificate-ink)" strokeWidth="18"/>
  <rect x="23" y="23" width="1154" height="207" fill="var(--certificate-ink)"/>
  <path d="M23 230H1177" stroke="var(--certificate-gold)" strokeWidth="5"/>
  <image href={logoUrl} x="88" y="82" width="94" height="88"/>
  <g fontFamily="var(--font-certificate-sans)" fill="var(--certificate-text)">
   <text x="207" y="123" fontSize="26" fontWeight="600" fill="var(--certificate-light)">SIGNAL CONNECT AFRICA</text>
   <text x="207" y="159" fontSize="20" fill="var(--certificate-gold)">ACADEMY</text>
   <circle cx="972" cy="229" r="112" fill="var(--certificate-canvas)" stroke="var(--certificate-seal)" strokeWidth="5"/>
   <circle cx="972" cy="229" r="99" fill="none" stroke="var(--certificate-seal)" strokeWidth="2"/>
   <g textAnchor="middle" fill="var(--certificate-seal)">
    <text x="972" y="187" fontSize="19" fontWeight="800">SCA ACADEMY</text>
    <path d="M938 225L964 251L1007 207" fill="none" stroke="var(--certificate-seal)" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round"/>
    <text x="972" y="291" fontSize="22" fontWeight="800">CERTIFIED</text>
   </g>
   <text x="180" y="346" fontSize={nameSize} fontWeight="700">{c.holder_name}</text>
   <line x1="180" y1="361" x2="700" y2="361" stroke="var(--certificate-rule)"/>
   <text x="180" y="388" fontSize="14">Learner</text>
   <text x="180" y="453" fontSize="16">has completed the course and passed the final examination in</text>
   {titleLines.map((line, i) => <text key={i} x="180" y={501 + i * Math.min(38, 100 / titleLines.length)} fontSize={Math.min(35, 1450 / Math.max(line.length, 1), 100 / titleLines.length)} fontWeight="700">{line}</text>)}
   <text x="180" y="619" fontSize="18" fontWeight="600">{date}</text>
   <text x="465" y="619" fontSize="18" fontWeight="600">{c.certificate_id}</text>
   <text x="850" y="619" fontSize="18" fontWeight="600">{c.exam_score == null ? '—' : `${c.exam_score}%`}</text>
   <line x1="180" y1="631" x2="415" y2="631" stroke="var(--certificate-rule)"/>
   <line x1="465" y1="631" x2="790" y2="631" stroke="var(--certificate-rule)"/>
   <line x1="850" y1="631" x2="1030" y2="631" stroke="var(--certificate-rule)"/>
   <text x="180" y="658" fontSize="13">Date issued</text><text x="465" y="658" fontSize="13">Certificate ID</text><text x="850" y="658" fontSize="13">Final exam score</text>
   <text x="180" y="735" fontSize="21" fontWeight="600">Signal Connect Africa</text>
   <text x="180" y="764" fontSize="13">Issuing authority · Certificate of Completion</text>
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
