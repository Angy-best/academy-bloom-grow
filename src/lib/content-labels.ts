/** Numbering belongs to the display, not to authored text; leave numeric question content intact. */
export function contentLabel(value: string) {
 return value.replace(/^\s*(?:(?:question|lesson|module)\s+\d+(?:\.\d+)*(?:[.):·\-]\s*|\s+)|\d+(?:\.\d+)*(?:[):·\-]\s*|\.\s+)|\d+\.\d+\s+)/i, '').trim();
}
export function optionLabel(value: string) {
 return value.replace(/^\s*[a-h][.)]\s*/i, '').trim();
}