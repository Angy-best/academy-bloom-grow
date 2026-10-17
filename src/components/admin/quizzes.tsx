import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Plus, Trash2, Pencil, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { courseContent, saveQuiz, saveQuestion, deleteItem } from '@/lib/admin.functions';
import { useAdminPrograms, Field } from './courses';
import { roundScore } from '@/lib/assessment-rules';
import { contentLabel, optionLabel } from '@/lib/content-labels';

type Content = Awaited<ReturnType<typeof courseContent>>;
type Quiz = Content['quizzes'][number];
type Question = Quiz['quiz_questions'][number];
type QType = 'single' | 'multiple' | 'truefalse' | 'text' | 'open';
const TYPE_LABELS: Record<QType, string> = { single: 'Single select', multiple: 'Multiple select', truefalse: 'True or false', text: 'Fill in the blank', open: 'Open answer' };
const isCorrect = (q: Question, i: number) => q.qtype === 'multiple' ? ((q.correct_mask >> i) & 1) === 1 : i === q.correct_index;

export function QuizManager() {
  const { data: programs = [] } = useAdminPrograms();
  const [programId, setProgramId] = useState('');
  const pid = programId || programs[0]?.id || '';
  return <div className="space-y-8">
    <header><p className="eyebrow">ASSESSMENTS</p><h1 className="mt-3 text-3xl font-bold">Quiz & Examination Management</h1><p className="mt-2 text-sm text-muted-foreground">Pick a course, then create module quizzes or a final examination.</p></header>
    <Field label="Course"><select value={pid} onChange={e => setProgramId(e.target.value)} className="h-11 w-full max-w-xl border bg-background px-3">{programs.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></Field>
    {pid && <QuizList key={pid} programId={pid} />}
  </div>;
}

function QuizList({ programId }: { programId: string }) {
  const qc = useQueryClient(); const key = ['admin-content', programId];
  const { data } = useQuery({ queryKey: key, queryFn: () => courseContent({ data: { programId } }) });
  const [editQuiz, setEditQuiz] = useState<Quiz | 'new' | null>(null);
  const [editQ, setEditQ] = useState<{ quiz: Quiz; q: Question | null } | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  async function remove(table: 'quizzes' | 'quiz_questions', id: string) { if (!confirm('Delete this item?')) return; await deleteItem({ data: { table, id } }); await refresh(); }
  return <div className="space-y-6">
    <Button onClick={() => setEditQuiz('new')}><Plus />New quiz or exam</Button>
    {!data.quizzes.length && <p className="text-sm text-muted-foreground">No quizzes for this course yet.</p>}
    {data.quizzes.map(q => <article key={q.id} className="border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-medium uppercase text-primary">{q.kind === 'final' ? 'Final examination' : `Module quiz${q.module_id ? ` · ${data.modules.find(m => m.id === q.module_id)?.title ?? ''}` : ''}`}</p><h2 className="mt-1 text-lg font-bold">{q.title}</h2><p className="text-sm text-muted-foreground">Pass mark {q.pass_mark}% · {q.time_limit_minutes ? `${q.time_limit_minutes} min time limit` : 'No time limit'} · {q.quiz_questions.length} questions</p></div>
        <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setEditQuiz(q)}><Pencil />Settings</Button><Button size="icon" variant="ghost" aria-label="Delete quiz" onClick={() => remove('quizzes', q.id)}><Trash2 /></Button></div></div>
      <ol className="mt-4 space-y-3">{q.quiz_questions.map((qq, i) => <li key={qq.id} className="bg-muted p-3 text-sm"><div className="flex justify-between gap-2"><strong>{i + 1}. {contentLabel(qq.prompt)}</strong><span className="flex shrink-0 gap-1"><Button size="icon" variant="ghost" aria-label="Edit question" onClick={() => setEditQ({ quiz: q, q: qq })}><Pencil /></Button><Button size="icon" variant="ghost" aria-label="Delete question" onClick={() => remove('quiz_questions', qq.id)}><Trash2 /></Button></span></div><p className="mt-1 text-xs uppercase text-muted-foreground">{TYPE_LABELS[qq.qtype as QType] ?? 'Single select'}</p>{qq.qtype === 'text' ? <p className="mt-2 font-semibold text-primary">Accepted: {qq.accepted_answers.join(' · ')}</p> : qq.qtype === 'open' ? <p className="mt-2 text-muted-foreground">Open answer — not marked automatically.</p> : <ul className="mt-2 space-y-1">{qq.options.map((o, oi) => { const ok = isCorrect(qq, oi); return <li key={oi} className={ok ? 'font-semibold text-primary' : ''}>{String.fromCharCode(65 + oi)}. {optionLabel(o)} {ok && <Check className="inline" size={14} />}</li>; })}</ul>}</li>)}</ol>
      <Button size="sm" variant="outline" className="mt-3" onClick={() => setEditQ({ quiz: q, q: null })}><Plus />Add question</Button>
      <details className="mt-5 border-t pt-4"><summary className="cursor-pointer text-sm font-semibold">Learners’ scores ({q.attempts.length})</summary>{q.attempts.length ? <table className="mt-3 w-full text-left text-sm"><thead><tr><th className="py-2">Learner</th><th>Score</th><th>Result</th><th>Date</th></tr></thead><tbody>{q.attempts.map(a => <tr key={a.id} className="border-t"><td className="py-2">{a.profiles ? `${a.profiles.first_name} ${a.profiles.last_name}` : '—'}</td><td>{roundScore(a.score)}%</td><td className={a.passed ? 'text-primary' : 'text-destructive'}>{a.passed ? 'Passed' : 'Failed'}</td><td>{new Date(a.completed_at).toLocaleDateString('en-GB')}</td></tr>)}</tbody></table> : <p className="mt-2 text-sm text-muted-foreground">No attempts yet.</p>}</details>
    </article>)}
    {editQuiz && <QuizForm programId={programId} quiz={editQuiz === 'new' ? null : editQuiz} modules={data.modules} onClose={() => setEditQuiz(null)} onSaved={async () => { setEditQuiz(null); await refresh(); }} />}
    {editQ && <QuestionForm quiz={editQ.quiz} question={editQ.q} onClose={() => setEditQ(null)} onSaved={async () => { setEditQ(null); await refresh(); }} />}
  </div>;
}

function QuizForm({ programId, quiz, modules, onClose, onSaved }: { programId: string; quiz: Quiz | null; modules: Content['modules']; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState<'module' | 'final'>(quiz?.kind === 'final' ? 'final' : 'module'); const [err, setErr] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); const t = String(f.get('time') ?? '');
    try { await saveQuiz({ data: { ...(quiz ? { id: quiz.id } : {}), program_id: programId, kind, module_id: kind === 'module' && f.get('module') ? String(f.get('module')) : null, title: String(f.get('title')), pass_mark: Number(f.get('pass_mark')), time_limit_minutes: t ? Number(t) : null } }); onSaved(); } catch { setErr('Please check the details.'); }
  }
  return <Dialog open onOpenChange={o => { if (!o) onClose(); }}><DialogContent><DialogTitle>{quiz ? 'Quiz settings' : 'New quiz or exam'}</DialogTitle><DialogDescription>Set the pass mark and optional time limit.</DialogDescription>
    <form onSubmit={submit} className="space-y-4"><Field label="Type"><select value={kind} onChange={e => setKind(e.target.value as 'module')} className="h-10 w-full border bg-background px-3"><option value="module">Module quiz</option><option value="final">Final examination</option></select></Field>
      {kind === 'module' && <Field label="Module"><select name="module" defaultValue={quiz?.module_id ?? ''} className="h-10 w-full border bg-background px-3"><option value="">— Choose module —</option>{modules.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select></Field>}
      <Field label="Title"><Input name="title" defaultValue={quiz?.title ?? (kind === 'final' ? 'Final Examination' : '')} required /></Field>
      <div className="grid grid-cols-2 gap-4"><Field label="Pass mark (%)"><Input name="pass_mark" type="number" min={0} max={100} defaultValue={quiz?.pass_mark ?? 70} required /></Field><Field label="Time limit (minutes)"><Input name="time" type="number" min={1} defaultValue={quiz?.time_limit_minutes ?? ''} placeholder="None" /></Field></div>
      {err && <p className="text-sm text-destructive">{err}</p>}<Button>Save</Button></form></DialogContent></Dialog>;
}

function QuestionForm({ quiz, question, onClose, onSaved }: { quiz: Quiz; question: Question | null; onClose: () => void; onSaved: () => void }) {
  const [qtype, setQtype] = useState<QType>((question?.qtype as QType) ?? 'single');
  const [options, setOptions] = useState<string[]>(question?.options?.length ? question.options : ['', '', '', '']);
  const [correct, setCorrect] = useState(question?.correct_index ?? 0);
  const [mask, setMask] = useState(question?.correct_mask ?? 0);
  const [accepted, setAccepted] = useState((question?.accepted_answers ?? []).join(', '));
  const [err, setErr] = useState('');
  function changeType(t: QType) { setQtype(t); if (t === 'truefalse') { setOptions(['True', 'False']); setCorrect(0); } else if (qtype === 'truefalse') setOptions(['', '', '', '']); setMask(0); }
  const choice = qtype !== 'text' && qtype !== 'open';
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget); const filled = choice ? options.map(o => o.trim()) : [];
    if (filled.some(o => !o)) { setErr('Fill in every option or remove empty ones.'); return; }
    if (qtype === 'multiple' && !mask) { setErr('Tick at least one correct answer.'); return; }
    const acc = accepted.split(',').map(a => a.trim()).filter(Boolean);
    if (qtype === 'text' && !acc.length) { setErr('Add at least one accepted answer.'); return; }
    try { await saveQuestion({ data: { ...(question ? { id: question.id } : {}), quiz_id: quiz.id, qtype, prompt: String(f.get('prompt')), options: filled, correct_index: qtype === 'single' || qtype === 'truefalse' ? correct : 0, correct_mask: qtype === 'multiple' ? mask : 0, accepted_answers: qtype === 'text' ? acc : [], sort_order: question?.sort_order ?? quiz.quiz_questions.length } }); onSaved(); } catch { setErr('Please check the question.'); }
  }
  return <Dialog open onOpenChange={o => { if (!o) onClose(); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg"><DialogTitle>{question ? 'Edit question' : 'Add question'}</DialogTitle><DialogDescription>{qtype === 'multiple' ? 'Tick every correct answer.' : qtype === 'text' ? 'Typed answers are marked ignoring capital letters and punctuation.' : qtype === 'open' ? 'Open answers are not marked automatically.' : 'Select the circle next to the correct answer.'}</DialogDescription>
    <form onSubmit={submit} className="space-y-4"><Field label="Question type"><select value={qtype} onChange={e => changeType(e.target.value as QType)} className="h-10 w-full border bg-background px-3">{(Object.keys(TYPE_LABELS) as QType[]).map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}</select></Field>
      <Field label="Question"><Textarea name="prompt" defaultValue={question?.prompt} required /></Field>
      {choice && options.map((o, i) => <div key={i} className="flex items-center gap-2"><input type={qtype === 'multiple' ? 'checkbox' : 'radio'} name="correct" aria-label={`Option ${String.fromCharCode(65 + i)} is correct`} checked={qtype === 'multiple' ? ((mask >> i) & 1) === 1 : correct === i} onChange={() => qtype === 'multiple' ? setMask(mask ^ (1 << i)) : setCorrect(i)} /><Input value={o} disabled={qtype === 'truefalse'} placeholder={`Option ${String.fromCharCode(65 + i)}`} onChange={e => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />{qtype !== 'truefalse' && options.length > 2 && <Button type="button" size="icon" variant="ghost" aria-label="Remove option" onClick={() => { setOptions(options.filter((_, j) => j !== i)); if (correct >= i && correct > 0) setCorrect(correct - 1); setMask((mask & ((1 << i) - 1)) | ((mask >> (i + 1)) << i)); }}><Trash2 /></Button>}</div>)}
      {choice && qtype !== 'truefalse' && options.length < 8 && <Button type="button" size="sm" variant="outline" onClick={() => setOptions([...options, ''])}><Plus />Add option</Button>}
      {qtype === 'text' && <Field label="Accepted answers (separate with commas)"><Input value={accepted} onChange={e => setAccepted(e.target.value)} placeholder="secret, a secret" /></Field>}
      {err && <p className="text-sm text-destructive">{err}</p>}<Button>Save question</Button></form></DialogContent></Dialog>;
}
