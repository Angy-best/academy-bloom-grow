import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ArrowUp, ArrowDown, Trash2, Plus, Pencil, Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { adminPrograms, saveProgram, setPublished, courseContent, saveModule, saveLesson, deleteItem, reorder, createUploadUrl, fileLink, deleteCourse, curriculumStatus, prepareCurriculum } from '@/lib/admin.functions';
import { formatFee } from '@/lib/catalog-rules';
import { contentLabel } from '@/lib/content-labels';

type Program = Awaited<ReturnType<typeof adminPrograms>>[number];
type Content = Awaited<ReturnType<typeof courseContent>>;
type Lesson = Content['modules'][number]['course_lessons'][number];

export function useAdminPrograms() { return useQuery({ queryKey: ['admin-programs'], queryFn: () => adminPrograms() }); }
export function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block text-sm"><span className="mb-2 block font-medium">{label}</span>{children}</label>; }
export function move<T>(list: T[], i: number, d: number) { const n = [...list]; const j = i + d; const a = n[i], b = n[j]; if (j < 0 || j >= n.length || a === undefined || b === undefined) return n; n[i] = b; n[j] = a; return n; }

export function CourseManager() {
  const qc = useQueryClient();
  const { data: programs = [], isLoading } = useAdminPrograms();
  const [editing, setEditing] = useState<Program | 'new' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [deleting, setDeleting] = useState<Program | null>(null);
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState<string | null>(null);
  const { data: jobs = [] } = useQuery({ queryKey: ['admin-curricula'], queryFn: () => curriculumStatus() });
  async function removeCourse() { if (!deleting) return; setBusy(true); try { await deleteCourse({ data: { id: deleting.id } }); setDeleting(null); setMsg('Course deleted. Existing learner achievements are retained.'); await qc.invalidateQueries(); } catch (e) { setMsg(e instanceof Error ? e.message : 'Unable to delete course.'); } finally { setBusy(false); } }
  async function prepare(id: string) { setPreparing(id); try { const result = await prepareCurriculum({ data: { id, resume: true } }); setMsg(result.status === 'completed' ? 'Course preparation complete.' : 'One stage saved. Continue preparation when you are ready; no background checks are running.'); await qc.invalidateQueries({ queryKey: ['admin-curricula'] }); await qc.invalidateQueries({ queryKey: ['admin-content', id] }); } catch (e) { setMsg(e instanceof Error ? e.message : 'Course preparation failed.'); } finally { setPreparing(null); } }
  async function toggle(p: Program) { await setPublished({ data: { id: p.id, published: !p.published } }); await qc.invalidateQueries({ queryKey: ['admin-programs'] }); }
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading courses…</p>;
  return <div className="space-y-8">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">COURSES</p><h1 className="mt-3 text-3xl font-bold">Course Management</h1><p className="mt-2 text-sm text-muted-foreground">Create courses, set prices, publish them, and add modules, lessons and files.</p></div><Button onClick={() => setEditing('new')}><Plus />New course</Button></header>
    {msg && <p role="status" className="border-l-2 border-primary pl-4 text-sm">{msg}</p>}
    <div className="space-y-4">{programs.map(p => <article key={p.id} className="border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="text-xs font-medium uppercase text-primary">{p.catalog_section} · {p.published ? 'Published' : 'Hidden'}</p><h2 className="mt-1 text-lg font-bold">{p.title}</h2><p className="text-sm text-muted-foreground">{formatFee(p.fee_ngn)} · {p.category}</p></div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => setEditing(p)}><Pencil />Edit</Button><Button variant="outline" size="sm" onClick={() => toggle(p)}>{p.published ? 'Unpublish' : 'Publish'}</Button><Button size="sm" onClick={() => setOpen(open === p.id ? null : p.id)}>{open === p.id ? 'Close content' : 'Modules & lessons'}</Button>{!p.published && <Button size="icon" variant="ghost" className="text-destructive" aria-label={`Delete ${p.title}`} title="Delete unpublished course" onClick={() => setDeleting(p)}><Trash2 /></Button>}</div></div>
      {p.fee_ngn === 0 && p.catalog_section !== 'featured' && <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-sm"><span>Course preparation: {jobs.find(j => j.program_id === p.id)?.status ?? 'Not started'} {jobs.find(j => j.program_id === p.id)?.step ? `· ${Math.min(jobs.find(j => j.program_id === p.id)?.step ?? 0, 7)}/7 stages` : ''}</span>{jobs.find(j => j.program_id === p.id)?.status !== 'completed' && <Button variant="outline" size="sm" disabled={preparing !== null} onClick={() => prepare(p.id)}>{preparing === p.id ? 'Preparing…' : 'Prepare free course'}</Button>}{jobs.find(j => j.program_id === p.id)?.error_message && <p role="alert" className="w-full text-destructive">{jobs.find(j => j.program_id === p.id)?.error_message}</p>}</div>}
      {open === p.id && <ContentEditor programId={p.id} onMessage={setMsg} />}
    </article>)}</div>
    {editing && <ProgramForm program={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); setMsg('Course saved.'); await qc.invalidateQueries({ queryKey: ['admin-programs'] }); }} />}
    <Dialog open={!!deleting} onOpenChange={o => { if (!o && !busy) setDeleting(null); }}><DialogContent><DialogTitle>Delete unpublished course?</DialogTitle><DialogDescription>“{deleting?.title}” will be removed from Course Management and the catalog. Existing learner records and earned certificates will be retained.</DialogDescription><div className="flex justify-end gap-3"><Button variant="outline" disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={removeCourse}><Trash2 />{busy ? 'Deleting…' : 'Delete course'}</Button></div></DialogContent></Dialog>
  </div>;
}

function ProgramForm({ program, onClose, onSaved }: { program: Program | null; onClose: () => void; onSaved: () => void }) {
  const [err, setErr] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('');
    const f = new FormData(e.currentTarget); const s = (k: string) => String(f.get(k) ?? ''); const n = (k: string) => (s(k) === '' ? null : Number(s(k)));
    try {
      await saveProgram({ data: { ...(program ? { id: program.id } : {}), title: s('title'), description: s('description'), certification_type: s('certification_type'), category: s('category'), duration: s('duration'), fee_ngn: Number(s('fee_ngn') || 0), catalog_section: s('catalog_section') as 'program', modules: n('modules'), lessons: n('lessons'), published: f.get('published') === 'on' } });
      onSaved();
    } catch { setErr('Please fill in every required field correctly.'); }
  }
  return <Dialog open onOpenChange={o => { if (!o) onClose(); }}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogTitle>{program ? 'Edit course' : 'New course'}</DialogTitle><DialogDescription>Details shown to learners on the Academy.</DialogDescription>
    <form onSubmit={submit} className="space-y-4">
      <Field label="Title"><Input name="title" defaultValue={program?.title} required /></Field>
      <Field label="Short description"><Textarea name="description" defaultValue={program?.description} required /></Field>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Type (e.g. Professional Certificate Program)"><Input name="certification_type" defaultValue={program?.certification_type} required /></Field><Field label="Category"><Input name="category" defaultValue={program?.category} required /></Field>
        <Field label="Price (₦, 0 = free)"><Input name="fee_ngn" type="number" min={0} defaultValue={program?.fee_ngn ?? 0} /></Field><Field label="Section"><select name="catalog_section" defaultValue={program?.catalog_section ?? 'program'} className="h-10 w-full border bg-background px-3"><option value="featured">Featured certification</option><option value="certification">Certification</option><option value="program">Professional certificate program</option></select></Field>
        <Field label="Duration"><Input name="duration" defaultValue={program?.duration} /></Field><Field label="Modules / Lessons"><div className="flex gap-2"><Input name="modules" type="number" min={0} defaultValue={program?.modules ?? ''} /><Input name="lessons" type="number" min={0} defaultValue={program?.lessons ?? ''} /></div></Field></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={program?.published ?? false} />Published (visible to learners)</label>
      {err && <p className="text-sm text-destructive">{err}</p>}<Button>Save course</Button>
    </form></DialogContent></Dialog>;
}

function ContentEditor({ programId, onMessage }: { programId: string; onMessage: (m: string) => void }) {
  const qc = useQueryClient();
  const key = ['admin-content', programId];
  const { data } = useQuery({ queryKey: key, queryFn: () => courseContent({ data: { programId } }) });
  const [newModule, setNewModule] = useState('');
  const [lessonFor, setLessonFor] = useState<{ moduleId: string; lesson: Lesson | null; order: number } | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  if (!data) return <p className="border-t p-5 text-sm text-muted-foreground">Loading…</p>;
  const mods = data.modules;
  async function addModule() { if (!newModule.trim()) return; await saveModule({ data: { program_id: programId, title: newModule, sort_order: mods.length } }); setNewModule(''); await refresh(); }
  async function remove(table: 'course_modules' | 'course_lessons', id: string) { if (!confirm('Delete this item?')) return; await deleteItem({ data: { table, id } }); await refresh(); }
  async function rename(id: string, title: string) { const t = prompt('Module title', title); if (t) { await saveModule({ data: { id, program_id: programId, title: t, sort_order: 0 } }); await refresh(); } }
  async function open(path: string) { const { url } = await fileLink({ data: { path } }); window.open(url, '_blank', 'noopener'); }
  return <div className="space-y-4 border-t bg-background p-5">
    {mods.map((m, i) => <div key={m.id} className="border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Module {i + 1}: {contentLabel(m.title)}</h3><div className="flex gap-1"><Button size="icon" variant="ghost" aria-label="Move up" onClick={async () => { await reorder({ data: { table: 'course_modules', ids: move(mods, i, -1).map(x => x.id) } }); await refresh(); }}><ArrowUp /></Button><Button size="icon" variant="ghost" aria-label="Move down" onClick={async () => { await reorder({ data: { table: 'course_modules', ids: move(mods, i, 1).map(x => x.id) } }); await refresh(); }}><ArrowDown /></Button><Button size="icon" variant="ghost" aria-label="Rename" onClick={() => rename(m.id, m.title)}><Pencil /></Button><Button size="icon" variant="ghost" aria-label="Delete module" onClick={() => remove('course_modules', m.id)}><Trash2 /></Button></div></div>
      <ol className="mt-3 space-y-2">{m.course_lessons.map((l, j) => <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 bg-muted px-3 py-2 text-sm"><span>{i + 1}.{j + 1} {contentLabel(l.title)} <span className="text-xs uppercase text-muted-foreground">· {l.content_type}</span>{l.file_path && <Button variant="link" className="ml-2 text-primary" onClick={() => { if (l.file_path) void open(l.file_path); }}><Paperclip className="inline" size={14} /> {l.file_name}</Button>}</span>
        <span className="flex gap-1"><Button size="icon" variant="ghost" aria-label="Move up" onClick={async () => { await reorder({ data: { table: 'course_lessons', ids: move(m.course_lessons, j, -1).map(x => x.id) } }); await refresh(); }}><ArrowUp /></Button><Button size="icon" variant="ghost" aria-label="Move down" onClick={async () => { await reorder({ data: { table: 'course_lessons', ids: move(m.course_lessons, j, 1).map(x => x.id) } }); await refresh(); }}><ArrowDown /></Button><Button size="icon" variant="ghost" aria-label="Edit lesson" onClick={() => setLessonFor({ moduleId: m.id, lesson: l, order: l.sort_order })}><Pencil /></Button><Button size="icon" variant="ghost" aria-label="Delete lesson" onClick={() => remove('course_lessons', l.id)}><Trash2 /></Button></span></li>)}</ol>
      <Button size="sm" variant="outline" className="mt-3" onClick={() => setLessonFor({ moduleId: m.id, lesson: null, order: m.course_lessons.length })}><Plus />Add lesson</Button>
    </div>)}
    <div className="flex gap-2"><Input placeholder="New module title" value={newModule} onChange={e => setNewModule(e.target.value)} /><Button onClick={addModule}><Plus />Add module</Button></div>
    {lessonFor && <LessonForm {...lessonFor} onClose={() => setLessonFor(null)} onSaved={async () => { setLessonFor(null); onMessage('Lesson saved.'); await refresh(); }} />}
  </div>;
}

function LessonForm({ moduleId, lesson, order, onClose, onSaved }: { moduleId: string; lesson: Lesson | null; order: number; onClose: () => void; onSaved: () => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.currentTarget); const file = f.get('file');
    try {
      let file_path = lesson?.file_path ?? null, file_name = lesson?.file_name ?? null;
      if (file instanceof File && file.size > 0) {
        const { path, token } = await createUploadUrl({ data: { fileName: file.name } });
        const { error } = await supabase.storage.from('course-materials').uploadToSignedUrl(path, token, file);
        if (error) throw error;
        file_path = path; file_name = file.name;
      }
      await saveLesson({ data: { ...(lesson ? { id: lesson.id } : {}), module_id: moduleId, title: String(f.get('title')), content_type: String(f.get('content_type')) as 'text', body: String(f.get('body') ?? '') || null, file_path, file_name, sort_order: order } });
      onSaved();
    } catch { setErr('Unable to save this lesson. Check the title and file.'); } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={o => { if (!o) onClose(); }}><DialogContent className="sm:max-w-lg"><DialogTitle>{lesson ? 'Edit lesson' : 'Add lesson'}</DialogTitle><DialogDescription>Add text and/or upload a video, PDF or presentation.</DialogDescription>
    <form onSubmit={submit} className="space-y-4"><Field label="Lesson title"><Input name="title" defaultValue={lesson?.title} required /></Field>
      <Field label="Type"><select name="content_type" defaultValue={lesson?.content_type ?? 'text'} className="h-10 w-full border bg-background px-3"><option value="text">Text</option><option value="video">Video</option><option value="pdf">PDF</option><option value="presentation">Presentation</option><option value="file">Other file</option></select></Field>
      <Field label="Lesson text (optional)"><Textarea name="body" rows={5} defaultValue={lesson?.body ?? ''} /></Field>
      <Field label={lesson?.file_name ? `Replace file (current: ${lesson.file_name})` : 'Upload file (optional, up to 500 MB)'}><Input name="file" type="file" accept="video/*,.pdf,.ppt,.pptx,.doc,.docx,.key" /></Field>
      {err && <p className="text-sm text-destructive">{err}</p>}<Button disabled={busy}>{busy ? 'Saving…' : 'Save lesson'}</Button></form></DialogContent></Dialog>;
}
