import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery, useQueryClient, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ArrowLeft, FileText, PlayCircle, Lock, Download, CircleCheck, TriangleAlert, Menu, ListChecks, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getCourseLessons, completeLesson, startAssessment } from '@/lib/learn.functions';
import { isFreeCourse, moduleQuizScore, EXAM_ONLY_REQUIREMENTS, courseScreen, type Assessment } from '@/lib/free-course-rules';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AssessmentNotice } from '@/components/academy/assessment-notice';
import { AssessmentPanel } from '@/components/academy/assessment';
import { academyHead, accountQuery } from '@/lib/academy-queries';
import { retryReady, displayDate, roundScore } from '@/lib/assessment-rules';
import { contentLabel } from '@/lib/content-labels';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { LessonBody } from '@/components/academy/lesson-body';
import { PaymentButton } from '@/components/academy/payment-button';

const courseQuery = (programId: string) => queryOptions({ queryKey: ['course-lessons', programId], queryFn: () => getCourseLessons({ data: { programId } }) });

export const Route = createFileRoute('/_authenticated/learn/$programId')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(courseQuery(params.programId)),
  head: ({ loaderData }) => { const p = (loaderData as { program?: { title?: string; description?: string } } | undefined)?.program; return academyHead(p?.title ?? 'Course', p?.description || 'Study your Signal Connect Africa Academy course modules and lessons.'); },
  errorComponent: ({ reset }) => <div className="site-width py-20"><h1 className="text-2xl font-bold">This course couldn’t load</h1><Button className="mt-4" onClick={reset}>Try again</Button></div>,
  notFoundComponent: () => <p className="site-width py-20">Course not found.</p>,
  component: Learn,
});

function Learn() {
  const { programId } = Route.useParams();
  const { data } = useSuspenseQuery(courseQuery(programId));
  const qc=useQueryClient();const [assessment,setAssessment]=useState<Assessment|null>(null);const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [notice,setNotice]=useState<string|null>(null);const [noticeDismissed,setNoticeDismissed]=useState(false);
  async function begin(quizId:string){setBusy(true);setMessage('');try{setAssessment(await startAssessment({data:{quizId}}));}catch(e){setMessage(e instanceof Error?e.message:'Unable to open assessment.');}finally{setBusy(false);}}
  async function done(lessonId:string){setBusy(true);try{await completeLesson({data:{lessonId}});await qc.invalidateQueries({queryKey:['course-lessons',programId]});await qc.invalidateQueries({queryKey:['academy-account']});}catch(e){setMessage(e instanceof Error?e.message:'Unable to record progress.');}finally{setBusy(false);}}
  const free=!!data&&isFreeCourse(data.program.fee_ngn,data.program.catalog_section);
  const {data:account}=useQuery(accountQuery);const lastAttempt=account?.attempts.find(a=>a.program_id===programId);const examClosed=!!lastAttempt&&!retryReady(lastAttempt);
  const screen=courseScreen(!!data?.locked,!!assessment,!!lastAttempt,!!data?.hasActiveSession);
  useEffect(()=>{if(data&&account&&!examClosed&&!free&&!data.locked&&!noticeDismissed)setNotice(data.quizzes.find(q=>q.kind==='final')?.id??'not-ready');},[data,account,examClosed,free,noticeDismissed]);
  const back = <Button asChild variant="ghost"><Link to="/dashboard" search={{}}><ArrowLeft />My Academy</Link></Button>;
  if (!data) return <main className="site-width py-16">{back}<p className="mt-6">This course isn’t available.</p></main>;
  return <main className="site-width py-12">
    {back}
    <p className="eyebrow mt-8">{data.program.certification_type}</p>
    <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{data.program.title}</h1>
    <p className="mt-4 max-w-2xl text-muted-foreground">{data.program.description}</p>
    {screen==='result' ? <section className="mt-10 border-t py-8"><h2 className="text-2xl">Assessment submitted</h2>{lastAttempt?.score===null&&<p className="mt-4">Thank you. Your result will be ready in 3 days after submission. Come back and check your portal for your result.</p>}<Button asChild variant="outline" className="mt-5"><Link to="/dashboard" search={{view:'certificates'}}>View result</Link></Button></section> : screen==='payment' && !account ? <p role="status" className="mt-10">Loading your assessment status…</p> : screen==='payment' ? <div className="mt-10 border bg-card p-8 text-center"><Lock className="mx-auto text-primary" /><p className="mt-4 font-semibold">Complete payment to unlock this course.</p><PaymentButton programId={programId} className="mt-5" label="Proceed to Payment"/></div>
      : !free ? <section className="mt-10 border-t py-8"><h2 className="text-2xl">Assessment</h2>{!assessment&&<div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-normal text-muted-foreground"><p className="flex items-center gap-2"><ListChecks size={16}/>Total Questions: {EXAM_ONLY_REQUIREMENTS.totalQuestions}</p><p className="flex items-center gap-2"><Target size={16}/>Passing Score: {EXAM_ONLY_REQUIREMENTS.passMark}%</p></div>}{assessment ? <AssessmentPanel key={assessment.session_id} assessment={assessment} proctored onDone={()=>{void qc.invalidateQueries({queryKey:['course-lessons',programId]});void qc.invalidateQueries({queryKey:['academy-account']});}}/> : examClosed && lastAttempt?.score===null ? <><Button variant="destructive" className="mt-5" onClick={()=>setMessage(`Your assessment has been submitted. Your result will be available on ${displayDate(lastAttempt.available_at)}.`)}>Assessment submitted</Button></> : examClosed ? <Button asChild variant="outline" className="mt-5"><Link to="/dashboard" search={{view:'certificates'}}>View result</Link></Button> : <Button className="mt-5" disabled={busy} onClick={()=>{const id=data.quizzes.find(q=>q.kind==='final')?.id??'not-ready';if(data.hasActiveSession&&id!=='not-ready')void begin(id);else setNotice(id);}}>{data.hasActiveSession?'Continue assessment':'Take assessment'}</Button>}</section>
      : data.modules.length === 0 && data.quizzes.length === 0 ? <p className="mt-10 border bg-card p-8 text-center text-muted-foreground">Lessons for this course will appear here soon.</p>
      : <CourseStepper data={data} free={free} busy={busy} assessment={assessment} onDone={done} onBegin={begin} onNotice={setNotice} onAssessmentDone={()=>{void qc.invalidateQueries({queryKey:['course-lessons',programId]});void qc.invalidateQueries({queryKey:['academy-account']});}} onModuleComplete={()=>setAssessment(null)}/>}
    <Dialog open={!!notice} onOpenChange={o=>{if(!o){setNoticeDismissed(true);setNotice(null);}}}><DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"><DialogTitle className="text-destructive">Before You Begin</DialogTitle><DialogDescription>Assessment rules and conditions</DialogDescription><AssessmentNotice/><div className="mt-2 flex flex-wrap gap-3"><Button onClick={()=>{const id=notice;setNoticeDismissed(true);setNotice(null);if(id==='not-ready'){setMessage('This assessment is not ready yet. Your enrollment remains in My Learning.');}else if(id)void begin(id);}}>Take Assessment</Button><Button variant="outline" onClick={()=>{setNoticeDismissed(true);setNotice(null);}}>No, Not Yet Ready</Button></div></DialogContent></Dialog>
    {message&&<p role="alert" className="mt-5 text-sm text-destructive">{message}</p>}
  </main>;
}


type CourseData = NonNullable<Awaited<ReturnType<typeof getCourseLessons>>>;
type Step = { key: string; label: string; module: number; kind: 'lesson'|'quiz'; done: boolean; lesson?: CourseData['modules'][number]['lessons'][number]; quizId?: string; moduleTitle: string; intro?: string|null; refs?: {title:string;url:string}[]; last: boolean };
function CourseStepper({ data, free, busy, assessment, onDone, onBegin, onNotice, onAssessmentDone, onModuleComplete }: { data: CourseData; free: boolean; busy: boolean; assessment: Assessment|null; onDone: (id: string) => Promise<void>; onBegin: (id: string) => Promise<void>; onNotice: (id: string) => void; onAssessmentDone: () => void; onModuleComplete: () => void }) {
  const steps: Step[] = [];
  data.modules.forEach((m, i) => {
    const quiz = data.quizzes.find(q => q.module_id === m.id && q.kind === 'module');
    m.lessons.forEach((l, j) => steps.push({ key: l.id, label: `${i + 1}.${j + 1}`, module: i, kind: 'lesson', done: data.completedLessons.includes(l.id), lesson: l, moduleTitle: m.title, intro: j === 0 ? m.introduction : null, refs: m.references, last: !quiz && j === m.lessons.length - 1 }));
    if (quiz) steps.push({ key: quiz.id, label: `${i + 1}.Q`, module: i, kind: 'quiz', quizId: quiz.id, done: data.completedModuleQuizzes.includes(quiz.id), moduleTitle: m.title, last: true });
  });
  const firstOpen = (() => { const k = steps.findIndex(s => !s.done); return k < 0 ? steps.length : k; })();
  const [idx, setIdx] = useState(firstOpen);
  const [contentsOpen, setContentsOpen] = useState(false);
  const finals = data.quizzes.filter(q => q.kind === 'final');
  const finalReady = !free || firstOpen === steps.length;
  const showFinal = finalReady && (idx >= steps.length || steps.length === 0);
  const step = steps[idx];
  const moveTo = (position: number) => { if (assessment?.kind === 'module') onModuleComplete(); setIdx(position); };
  const next = () => moveTo(Math.min(idx + 1, steps.length));
  const contents = <ol className="space-y-5 border-l">{data.modules.map((m, i) => <li key={m.id} className="pl-4">
    <p className="text-sm font-semibold">Module {i + 1}: {contentLabel(m.title)}</p>
    <ul className="mt-2 space-y-1">{steps.map((s, k) => ({ s, k })).filter(({ s }) => s.module === i).map(({ s, k }) => {
      const open = k <= firstOpen;
      return <li key={s.key}><Button variant="ghost" disabled={!open} onClick={() => { moveTo(k); setContentsOpen(false); }} className={`h-auto w-full justify-start gap-2 px-0 py-1 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50 ${k === idx && !showFinal ? 'font-semibold text-primary' : s.done ? 'text-success' : ''}`}>{s.done ? <CircleCheck size={15} className="shrink-0 text-success" /> : <span className="inline-block size-[15px] shrink-0 rounded-full border" />}<span className="shrink-0">{s.label}</span><span className="truncate">{s.kind === 'quiz' ? 'Module quiz' : contentLabel(s.lesson?.title ?? '')}</span></Button></li>;
    })}</ul></li>)}
    <li className="pl-4"><Button variant="ghost" disabled={!finalReady} onClick={() => { moveTo(steps.length); setContentsOpen(false); }} className={`h-auto justify-start gap-2 px-0 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${showFinal ? 'text-primary' : ''}`}>{finalReady ? <CircleCheck size={15} className="text-success" /> : <Lock size={15} />}Final Examination</Button></li>
  </ol>;
  return <div className="mt-8">
    {steps.length > 0 && <Sheet open={contentsOpen} onOpenChange={setContentsOpen}><SheetTrigger asChild><Button variant="outline" size="icon" className="sticky top-4 z-30" aria-label="Open table of contents" title="Table of contents"><Menu /></Button></SheetTrigger><SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto"><SheetTitle>Table of contents</SheetTitle><SheetDescription>Course modules and your current progress.</SheetDescription><nav className="mt-7" aria-label="Table of contents">{contents}</nav></SheetContent></Sheet>}
    <div className="mt-6 min-w-0">
    <div className="min-w-0">
      {step && !showFinal && <section className="border-t pt-6">
        <p className="eyebrow">Module {step.module + 1} · {contentLabel(step.moduleTitle)}</p>
        {step.intro && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{step.intro}</p>}
        {step.kind === 'lesson' && step.lesson && <>
          <h2 className="mt-5 flex items-center gap-2 text-xl font-bold">{step.lesson.content_type === 'video' ? <PlayCircle size={20} className="text-primary" /> : <FileText size={20} className="text-primary" />}{step.label} {contentLabel(step.lesson.title)}</h2>
          {step.lesson.body && <LessonBody body={step.lesson.body} />}
          {step.lesson.url && step.lesson.content_type === 'video' && <video controls preload="metadata" src={step.lesson.url} className="mt-4 w-full max-w-3xl bg-muted" />}
          {step.lesson.url && step.lesson.content_type === 'pdf' && <iframe title={step.lesson.title} src={step.lesson.url} className="mt-4 h-[70vh] w-full border" />}
          {step.lesson.url && <Button asChild variant="outline" size="sm" className="mt-4"><a href={step.lesson.url} target="_blank" rel="noopener noreferrer"><Download />{step.lesson.file_name ?? 'Open file'}</a></Button>}
        </>}
        {step.kind === 'quiz' && <><h2 className="mt-5 text-xl font-bold">Module {step.module + 1} Quiz</h2>{assessment?.kind === 'module' ? <AssessmentPanel key={assessment.session_id} assessment={assessment} onDone={onAssessmentDone}/> : step.quizId && moduleQuizScore(data.moduleQuizResults,step.quizId)!==null ? <p role="status" className="mt-5 text-3xl font-bold">{roundScore(moduleQuizScore(data.moduleQuizResults,step.quizId))}%</p> : <Button variant="outline" className="mt-4" disabled={busy || !!assessment} onClick={() => step.quizId && onBegin(step.quizId)}>Take module quiz</Button>}</>}
        {step.kind === 'lesson' && step.last && step.refs && step.refs.length > 0 && <div className="mt-6 border-t pt-5"><h3 className="text-sm font-semibold">References &amp; Further Reading</h3><ul className="mt-2 space-y-2 text-sm">{step.refs.filter(r => r.url.startsWith('https://')).map(r => <li key={r.url}><a className="text-primary underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a></li>)}</ul></div>}
        <div className="mt-8 flex flex-wrap items-center gap-3 border-t pt-5">
          {idx > 0 && <Button variant="ghost" onClick={() => moveTo(idx - 1)}><ArrowLeft />Previous</Button>}
          {step.kind === 'lesson' && step.lesson && (step.done
            ? <><span className="flex items-center gap-2 text-sm font-semibold text-success"><CircleCheck size={18} />Done</span><Button onClick={next}>Next</Button></>
            : free && <Button disabled={busy} onClick={async () => { if (step.lesson) { await onDone(step.lesson.id); next(); } }}><CircleCheck />{step.last ? 'Mark as done · Finish module' : 'Mark as done · Next'}</Button>)}
          {step.kind === 'quiz' && step.done && <Button onClick={next}>{idx === steps.length - 1 ? 'Continue to Final Examination' : `Continue to Module ${step.module + 2}`}</Button>}
        </div>
      </section>}
      {showFinal && finals.map(q => <div key={q.id} className="border-y py-8"><h2 className="text-2xl font-bold">Final Examination</h2><p className="my-4 text-sm text-muted-foreground">{free ? '50 questions · Pass mark: 70%' : `Pass mark: ${q.pass_mark}%${q.time_limit_minutes ? ` · ${q.time_limit_minutes} minutes` : ''}`}</p>{assessment?.kind === 'final' ? <AssessmentPanel key={assessment.session_id} assessment={assessment} proctored={!free} onDone={onAssessmentDone}/> : <div className="flex flex-wrap gap-3">{steps.length > 0 && <Button variant="ghost" onClick={() => setIdx(steps.length - 1)}><ArrowLeft />Previous</Button>}<Button disabled={busy || !!assessment} onClick={() => free || data.hasActiveSession ? onBegin(q.id) : onNotice(q.id)}>{data.hasActiveSession?'Continue assessment':'Start examination'}</Button></div>}</div>)}
      {showFinal && finals.length === 0 && <p className="border bg-card p-8 text-center text-muted-foreground">The final examination will appear here soon.</p>}
    </div>
    </div>
  </div>;
}