import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ArrowLeft, FileText, PlayCircle, Lock, Download, CircleCheck, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getCourseLessons, completeLesson, startAssessment } from '@/lib/learn.functions';
import { isFreeCourse, type Assessment } from '@/lib/free-course-rules';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AssessmentPanel } from '@/components/academy/assessment';
import { academyHead } from '@/lib/academy-queries';

const courseQuery = (programId: string) => queryOptions({ queryKey: ['course-lessons', programId], queryFn: () => getCourseLessons({ data: { programId } }) });

export const Route = createFileRoute('/_authenticated/learn/$programId')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(courseQuery(params.programId)),
  head: () => academyHead('Course', 'Study your Signal Connect Africa Academy course modules and lessons.'),
  errorComponent: ({ reset }) => <div className="site-width py-20"><h1 className="text-2xl font-bold">This course couldn’t load</h1><Button className="mt-4" onClick={reset}>Try again</Button></div>,
  notFoundComponent: () => <p className="site-width py-20">Course not found.</p>,
  component: Learn,
});

function Learn() {
  const { programId } = Route.useParams();
  const { data } = useSuspenseQuery(courseQuery(programId));
  const qc=useQueryClient();const [assessment,setAssessment]=useState<Assessment|null>(null);const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [notice,setNotice]=useState<string|null>(null);
  async function begin(quizId:string){setBusy(true);setMessage('');try{setAssessment(await startAssessment({data:{quizId}}));}catch(e){setMessage(e instanceof Error?e.message:'Unable to open assessment.');}finally{setBusy(false);}}
  async function done(lessonId:string){setBusy(true);try{await completeLesson({data:{lessonId}});await qc.invalidateQueries({queryKey:['course-lessons',programId]});await qc.invalidateQueries({queryKey:['academy-account']});}catch(e){setMessage(e instanceof Error?e.message:'Unable to record progress.');}finally{setBusy(false);}}
  const free=!!data&&isFreeCourse(data.program.fee_ngn,data.program.catalog_section);
  const back = <Button asChild variant="ghost"><Link to="/dashboard" search={{ view: 'my' }}><ArrowLeft />My Academy</Link></Button>;
  if (!data) return <main className="site-width py-16">{back}<p className="mt-6">This course isn’t available.</p></main>;
  return <main className="site-width py-12">
    {back}
    <p className="eyebrow mt-8">{data.program.certification_type}</p>
    <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{data.program.title}</h1>
    <p className="mt-4 max-w-2xl text-muted-foreground">{data.program.description}</p>
    {data.locked ? <div className="mt-10 border bg-card p-8 text-center"><Lock className="mx-auto text-primary" /><p className="mt-4 font-semibold">Complete payment to unlock this course.</p></div>
      : data.modules.length === 0 ? <p className="mt-10 border bg-card p-8 text-center text-muted-foreground">Lessons for this course will appear here soon.</p>
       : <div className="mt-10 space-y-8">{data.modules.map((m, i) => <section key={m.id} className="border-t pt-6">
        <h2 className="text-xl font-bold">Module {i + 1}: {m.title}</h2>
        {m.introduction&&<p className="mt-3 text-sm leading-relaxed text-muted-foreground">{m.introduction}</p>}
        <ol className="mt-5 space-y-6">{m.lessons.map((l, j) => <li key={l.id} className="border-t pt-5">
          <h3 className="flex items-center gap-2 font-semibold">{l.content_type === 'video' ? <PlayCircle size={18} className="text-primary" /> : <FileText size={18} className="text-primary" />}{j + 1}. {l.title}</h3>
          {l.body && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{l.body}</p>}
          {l.url && l.content_type === 'video' && <video controls preload="metadata" src={l.url} className="mt-4 w-full max-w-3xl bg-muted" />}
          {l.url && l.content_type === 'pdf' && <iframe title={l.title} src={l.url} className="mt-4 h-[70vh] w-full border" />}
          {l.url && <Button asChild variant="outline" size="sm" className="mt-4"><a href={l.url} target="_blank" rel="noopener noreferrer"><Download />{l.file_name ?? 'Open file'}</a></Button>}
          {isFreeCourse(data.program.fee_ngn,data.program.catalog_section)&&(data.completedLessons.includes(l.id)?<p className="mt-4 flex items-center gap-2 text-sm font-semibold text-success"><CircleCheck size={18}/>Done</p>:<Button variant="outline" size="sm" className="mt-4" disabled={busy} onClick={()=>done(l.id)}><CircleCheck/>Mark as done</Button>)}
        </li>)}</ol>
        {m.references.length>0&&<div className="mt-6 border-t pt-5"><h3 className="text-sm font-semibold">References &amp; Further Reading</h3><ul className="mt-2 space-y-2 text-sm">{m.references.filter(r=>r.url.startsWith('https://')).map(r=><li key={r.url}><a className="text-primary underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a></li>)}</ul></div>}
        {data.quizzes.filter(q=>q.module_id===m.id&&q.kind==='module').map(q=><div key={q.id} className="mt-6 flex flex-wrap items-center gap-3"><Button variant="outline" disabled={busy} onClick={()=>begin(q.id)}>Take module quiz</Button>{data.attempts.find(a=>a.quiz_id===q.id)&&<span className="text-sm">Last score: {data.attempts.find(a=>a.quiz_id===q.id)?.score}%</span>}</div>)}
      </section>)}</div>}
    {data.quizzes.filter(q=>q.kind==='final').map(q=><div key={q.id} className="mt-10 border-y py-8"><h2 className="text-2xl font-bold">Final Examination</h2><p className="my-4 text-sm text-muted-foreground">{free?'50 questions · Pass mark: 70%':`Pass mark: ${q.pass_mark}%${q.time_limit_minutes?` · ${q.time_limit_minutes} minutes`:''}`}</p>{data.attempts.find(a=>a.quiz_id===q.id)&&<p className="mb-4 text-sm">Last score: {data.attempts.find(a=>a.quiz_id===q.id)?.score}%</p>}<Button disabled={busy||!!assessment} onClick={()=>free?begin(q.id):setNotice(q.id)}>Start examination</Button></div>)}
    <Dialog open={!!notice} onOpenChange={o=>{if(!o)setNotice(null);}}><DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"><DialogTitle className="flex items-center gap-2"><TriangleAlert className="text-primary"/>Before you begin</DialogTitle><DialogDescription>Please read this notice carefully.</DialogDescription><div className="space-y-4 text-sm leading-relaxed">
      <section><h3 className="font-semibold">Device</h3><p>You are strongly advised not to use a mobile phone for this assessment, as the user experience may vary across devices. Phone calls or other interruptions may also affect your assessment.</p></section>
      <section><h3 className="font-semibold">Browser navigation</h3><p>Do not use your browser’s Back button during the assessment.</p></section>
      <section><h3 className="font-semibold">Assessment and proctoring requirements</h3><p>This is an AI-proctored assessment. You are required to remain focused on the browser tab running the assessment. Activities outside the assessment may result in its termination.</p><p className="mt-2">While taking the assessment, do not:</p><ul className="mt-1 list-disc space-y-1 pl-5"><li>Minimise the browser window.</li><li>Resize the browser window.</li><li>Open another browser tab.</li><li>Open another programme or application.</li><li>Take screenshots.</li><li>Use Ctrl + C.</li><li>Use Ctrl + V.</li><li>Press Print Screen.</li><li>Press F12.</li></ul></section>
      <section><h3 className="font-semibold">Other conditions</h3><ul className="list-disc space-y-1 pl-5"><li>Use a stable internet connection and a fully charged or plugged-in device.</li><li>Close other tabs and applications before you start.</li><li>Once started, the assessment cannot be paused or resumed.</li><li>If you leave or are removed, only the questions you answered will be scored, you forfeit the examination, and no refund will be issued.</li><li>The assessment must be completed by you alone, without outside help or materials.</li></ul></section>
    </div><div className="mt-2 flex flex-wrap gap-3"><Button onClick={()=>{const id=notice;setNotice(null);if(id)void begin(id);}}>Take assessment</Button><Button variant="outline" onClick={()=>setNotice(null)}>No, not yet ready</Button></div></DialogContent></Dialog>
    {message&&<p role="alert" className="mt-5 text-sm text-destructive">{message}</p>}
    {assessment&&<AssessmentPanel key={assessment.session_id} assessment={assessment} proctored={!free} onDone={()=>{void qc.invalidateQueries({queryKey:['course-lessons',programId]});void qc.invalidateQueries({queryKey:['academy-account']});}}/>}
  </main>;
}
