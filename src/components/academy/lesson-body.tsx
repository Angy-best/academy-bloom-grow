import type { ReactNode } from 'react';

// Renders lesson text with light formatting: "## " headings, "### " subheadings,
// "- " bullets, "1. " numbered steps, "Myth:" / "Fact:" / "Definition:" / "Example:" callouts.
// Plain paragraphs (older lessons) render unchanged.
export function LessonBody({ body }: { body: string }) {
  const out: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((t, i) => <li key={i}>{t}</li>);
    out.push(list.ordered ? <ol key={out.length} className="ml-5 list-decimal space-y-1.5">{items}</ol> : <ul key={out.length} className="ml-5 list-disc space-y-1.5">{items}</ul>);
    list = null;
  };
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const bullet = line.match(/^[-•]\s+(.*)$/);
    const num = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || num) {
      const ordered = !!num && !bullet;
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
      list.items.push((bullet ?? num)![1] ?? "");
      continue;
    }
    flush();
    const k = out.length;
    if (line.startsWith('### ')) out.push(<h4 key={k} className="pt-2 text-base font-semibold">{line.slice(4)}</h4>);
    else if (line.startsWith('## ')) out.push(<h3 key={k} className="pt-3 text-lg font-bold">{line.slice(3)}</h3>);
    else {
      const callout = line.match(/^(Myth|Fact|Definition|Example|Real-life example|Key point):\s*(.*)$/i);
      if (callout) {
        const label = (callout[1] ?? "").toLowerCase();
        const tone = label === 'myth' ? 'border-destructive' : label === 'fact' ? 'border-success' : 'border-primary';
        out.push(<p key={k} className={`border-l-2 ${tone} bg-muted/50 py-2 pl-4`}><strong>{callout[1]}:</strong> {callout[2]}</p>);
      } else out.push(<p key={k}>{line}</p>);
    }
  }
  flush();
  return <div className="mt-4 space-y-3 text-sm leading-relaxed">{out}</div>;
}
