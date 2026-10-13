import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import displayFont from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff?url';
import regularFont from '@fontsource/montserrat/files/montserrat-latin-400-normal.woff?url';
import semiboldFont from '@fontsource/montserrat/files/montserrat-latin-600-normal.woff?url';
import logo from '@/assets/certificate-logo-cropped.png.asset.json';

let logoPromise: Promise<string> | undefined;
function embeddedLogo() {
 logoPromise ??= fetch(logo.url).then(async response => {
  if (!response.ok) throw new Error('Unable to load the logo.');
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
   const reader = new FileReader();
   reader.onload = () => resolve(String(reader.result));
   reader.onerror = () => reject(new Error('Unable to read the logo.'));
   reader.readAsDataURL(blob);
  });
 }).catch(error => { logoPromise = undefined; throw error; });
 return logoPromise;
}
let fontsPromise: Promise<import('opentype.js').Font[]> | undefined;
function lettering() {
 fontsPromise ??= import('opentype.js').then(({ parse }) => Promise.all([displayFont, regularFont, semiboldFont].map(async url => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Unable to load credential lettering.');
  return parse(await response.arrayBuffer());
 }))).catch(error => { fontsPromise = undefined; throw error; });
 return fontsPromise;
}
export async function credentialPng(artwork: (logoUrl: string) => ReactElement, width = 2400, height = 1680) {
 const [logoUrl, fonts] = await Promise.all([embeddedLogo(), lettering()]);
 let svg = renderToStaticMarkup(artwork(logoUrl));
 const root = getComputedStyle(document.documentElement);
 for (const token of ['ink','canvas','gold','light','text','rule','badge','professional-canvas','wave','wave-end','honour','honour-highlight','honour-edge']) {
  svg = svg.replaceAll(`var(--certificate-${token})`, root.getPropertyValue(`--certificate-${token}`).trim());
 }
 const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
 function inherited(node: Element, attribute: string): string {
  return node.getAttribute(attribute) ?? (node.parentElement ? inherited(node.parentElement, attribute) : '');
 }
 for (const text of doc.querySelectorAll('text')) {
  const family = inherited(text, 'font-family');
  const font = fonts[family.includes('display') ? 0 : inherited(text, 'font-weight') === '600' ? 2 : 1];
  if (!font) throw new Error('Unable to render credential lettering.');
  const label = text.textContent ?? '', size = Number(text.getAttribute('font-size'));
  const anchor = inherited(text, 'text-anchor');
  const advance = font.getAdvanceWidth(label, size);
  const x = Number(text.getAttribute('x')) - (anchor === 'middle' ? advance / 2 : anchor === 'end' ? advance : 0);
  const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', font.getPath(label, x, Number(text.getAttribute('y')), size).toPathData(3));
  if (text.hasAttribute('fill')) path.setAttribute('fill', text.getAttribute('fill') ?? '');
  text.replaceWith(path);
 }
 svg = new XMLSerializer().serializeToString(doc);
 const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
 try {
  const image = new Image(); image.src = url; await image.decode();
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create your image.');
  ctx.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Unable to create your download.');
  return blob;
 } finally { URL.revokeObjectURL(url); }
}

export function saveCredential(blob: Blob, filename: string) {
 const url = URL.createObjectURL(blob);
 const anchor = document.createElement('a');
 anchor.href = url; anchor.download = filename;
 document.body.appendChild(anchor); anchor.click(); anchor.remove();
 // Mobile browsers need the URL to stay alive while the download is handed off.
 window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}