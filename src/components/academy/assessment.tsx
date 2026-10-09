import { useEffect, useRef, useState } from 'react';
import { Download, ShieldCheck, CircleCheck, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { Assessment } from '@/lib/free-course-rules';
import { submitAssessment } from '@/lib/learn.functions';
import { CertificatePreview, downloadCertificate, type CertificateData } from './certificate';
import { VerificationModal } from './verification';
export function AssessmentPanel({ assessment, onDone, onModuleComplete, proctored=false }: { assessment: Assessment; onDone: () => void; onModuleComplete?: () => void; proctored?: boolean }) {
 const [answers, setAnswers] = useState<number[]>(Array(assessment.questions.length).fill(-1));
 const [result, setResult] = useState<{score:number;passed:boolean;certificate:CertificateData|null}|null>(null);
 const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [reveal,setReveal]=useState(false); const [verify,setVerify]=useState(false);
 const [remaining,setRemaining]=useState<number|null>(null);
 useEffect(()=>{ if(!assessment.deadline)return; const deadline=Date.parse(assessment.deadline); const update=()=>setRemaining(Math.max(0,Math.ceil((deadline-Date.now())/1000))); update(); const interval=setInterval(update,1000);return()=>clearInterval(interval); },[assessment.deadline]);
  const answersRef=useRef(answers);answersRef.current=answers;const sentRef=useRef(false);const [ended,setEnded]=useState('');
  useEffect(()=>{if(!proctored||result)return;
   const end=(why:string)=>{if(sentRef.current)return;setEnded(why);void submit();};
   const onUnload=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
   const onVis=()=>{if(document.hidden)end('You left the assessment tab.');};
   const onBlur=()=>end('The assessment window lost focus.');
   const onResize=()=>end('The browser window was resized.');
   const onKey=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if(k==='printscreen'||k==='f12'||((e.ctrlKey||e.metaKey)&&(k==='c'||k==='v'||k==='p'||k==='s'))){e.preventDefault();end('A restricted key was pressed.');}};
   const block=(e:Event)=>e.preventDefault();
   const warn='If you leave, you will forfeit this examination and no refund will be issued. Only the questions you answered will be scored. Leave now?';
   history.pushState(null,'',location.href);
   const onPop=()=>{if(window.confirm(warn))end('You left the assessment.');else history.pushState(null,'',location.href);};
   window.addEventListener('beforeunload',onUnload);document.addEventListener('visibilitychange',onVis);window.addEventListener('blur',onBlur);window.addEventListener('resize',onResize);window.addEventListener('keydown',onKey);window.addEventListener('popstate',onPop);document.addEventListener('copy',block);document.addEventListener('paste',block);document.addEventListener('contextmenu',block);
   return()=>{window.removeEventListener('beforeunload',onUnload);document.removeEventListener('visibilitychange',onVis);window.removeEventListener('blur',onBlur);window.removeEventListener('resize',onResize);window.removeEventListener('keydown',onKey);window.removeEventListener('popstate',onPop);document.removeEventListener('copy',block);document.removeEventListener('paste',block);document.removeEventListener('contextmenu',block);};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[proctored,result]);
  useEffect(()=>{if(remaining===0&&!result&&!sentRef.current){setEnded('Time is up.');void submit();}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[remaining]);
  function exit(){if(window.confirm('If you leave, you will forfeit this examination and no refund will be issued. Only the questions you answered will be scored. Leave now?')){setEnded('You exited the assessment.');void submit();}}
   async function submit(){if(sentRef.current)return;sentRef.current=true;const answers=answersRef.current;setBusy(true);setError('');try{const r=await submitAssessment({data:{sessionId:assessment.session_id,answers}});setResult(r);onDone();if(assessment.kind==='module')return;setReveal(!!r.certificate);}catch(e){sentRef.current=false;setError(e instanceof Error?e.message:'Unable to submit examination.');}finally{setBusy(false);}}
  return <section className="mt-5" aria-label={assessment.title}><header className="mb-6 flex flex-wrap items-center justify-between gap-3">{assessment.kind!=='module'&&<h2 className="text-2xl font-bold">{assessment.title}</h2>}{remaining!==null&&!result&&<span className="flex items-center gap-2 text-sm"><Clock size={17}/>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</span>}</header>
  {!result?<><ol className="space-y-8 select-none" onCopy={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='c')e.preventDefault();}}>{assessment.questions.map((q,i)=><li key={q.id}><fieldset disabled={busy||remaining===0}><legend className="mb-3 font-medium">{i+1}. {q.prompt}</legend><div className="grid gap-2">{q.options.map((option,index)=><label key={index} className="flex cursor-pointer items-start gap-3 border px-4 py-3 text-sm"><input className="mt-1 shrink-0 accent-primary" type="radio" name={q.id} value={index} checked={answers[i]===index} onChange={()=>setAnswers(a=>a.map((v,j)=>j===i?index:v))}/><span>{option}</span></label>)}</div></fieldset></li>)}</ol><div className="mt-8 flex flex-wrap items-center gap-4"><Button disabled={busy} onClick={submit}>{busy?'Submitting…':'Submit answers'}</Button><p className="text-sm text-muted-foreground">{answers.filter(a=>a>=0).length} of {answers.length} answered</p>{proctored&&<Button variant="outline" disabled={busy} onClick={exit}>Exit examination</Button>}</div></>:assessment.kind==='module'?<div role="status" className="py-5"><h3 className="text-3xl font-bold">{result.score}%</h3></div>:<div role="status" className="space-y-4 py-5">{ended&&<p className="text-sm text-destructive">Assessment ended: {ended}</p>}<h3 className="text-3xl font-bold">{result.score}% · {result.passed?'PASS':'FAIL'}</h3><p>{proctored?'Your result was calculated from the questions you answered.':result.passed?'Congratulations—your certificate has been issued.':'A score of at least 70% is required. No certificate was issued.'}</p>{result.certificate&&<Button onClick={()=>setReveal(true)}>View certificate</Button>}</div>}
  {error&&<p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
  <Dialog open={reveal} onOpenChange={setReveal}><DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-4xl"><DialogTitle className="flex items-center gap-2"><CircleCheck className="text-success"/>Your achievement, made official.</DialogTitle><DialogDescription>{result?.score}% · Final Examination passed</DialogDescription>{result?.certificate&&<div className="certificate-reveal"><CertificatePreview certificate={result.certificate}/><div className="mt-5 flex flex-wrap gap-3"><Button onClick={()=>{if(result.certificate)void downloadCertificate(result.certificate).catch(e=>setError(e.message));}}><Download/>Download certificate</Button><Button variant="outline" onClick={()=>setVerify(true)}><ShieldCheck/>Verify</Button></div></div>}</DialogContent></Dialog>
  {result?.certificate&&verify&&<VerificationModal open onOpenChange={setVerify} initialValue={result.certificate.certificate_id}/>} 
 </section>;
}