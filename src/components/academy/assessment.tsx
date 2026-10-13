import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, ArrowRight, Check, Clock, CircleCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { Assessment } from '@/lib/free-course-rules';
import type { AssessmentResult } from '@/lib/assessment-rules';
import { submitAssessment, saveAssessmentAnswers } from '@/lib/learn.functions';
import { AssessmentResultView } from './assessment-result';
import { contentLabel, optionLabel } from '@/lib/content-labels';

export function AssessmentPanel({assessment,onDone,proctored=false}:{assessment:Assessment;onDone:()=>void;onModuleComplete?:()=>void;proctored?:boolean}) {
 const initial=assessment.answers?.length===assessment.questions.length?assessment.answers:Array(assessment.questions.length).fill(-1) as number[];
 const [answers,setAnswers]=useState<number[]>(initial),[index,setIndex]=useState(0),[result,setResult]=useState<AssessmentResult|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[saveStatus,setSaveStatus]=useState(initial.some(v=>v>=0)?'Answer saved':'Ready'),[remaining,setRemaining]=useState<number|null>(assessment.remaining_seconds??null),[offline,setOffline]=useState(false);
 const [expired,setExpired]=useState(false);const answersRef=useRef(answers),sent=useRef(false),queue=useRef<Promise<unknown>>(Promise.resolve()),paused=useRef(false);
 const saveFn=useServerFn(saveAssessmentAnswers),submitFn=useServerFn(submitAssessment);
 answersRef.current=answers;
 function persist(pause=false,interrupted=false){
  setSaveStatus('Saving…'); const values=[...answersRef.current];
  queue.current=queue.current.catch(()=>undefined).then(async()=>{const r=await saveFn({data:{sessionId:assessment.session_id,answers:values,pause,interrupted}});setRemaining(r.remaining_seconds);setSaveStatus('Answer saved');}).catch(()=>{setSaveStatus('Not saved — reconnecting');});
  return queue.current;
 }
 function choose(value:number){const next=answersRef.current.map((v,i)=>i===index?value:v);answersRef.current=next;setAnswers(next);if(navigator.onLine)void persist();else setSaveStatus('Offline — saved on this device');}
 async function submit(){if(sent.current)return;sent.current=true;setBusy(true);setError('');setConfirm(false);try{await queue.current;const r=await submitFn({data:{sessionId:assessment.session_id,answers:answersRef.current}});setResult(r);onDone();}catch(e){sent.current=false;setError(e instanceof Error?e.message:'Unable to submit. Your saved answers remain available.');}finally{setBusy(false);}}
 useEffect(()=>{
  if(result)return;
  const key=`sca-assessment-${assessment.session_id}`;
  try{const stored=JSON.parse(localStorage.getItem(key)??'null') as number[]|null;if(stored?.length===initial.length&&stored.every(v=>Number.isInteger(v)&&v>=-1&&v<=7)){answersRef.current=stored;setAnswers(stored);void persist();}}catch{/* Recovery cache is optional. */}
  const tick=setInterval(()=>{if(!paused.current)setRemaining(v=>v===null?null:Math.max(0,v-1));},1000);
  const sync=assessment.remaining_seconds===null||assessment.remaining_seconds===undefined?null:setInterval(()=>{if(!paused.current&&!sent.current)void persist();},20000);
  const onOffline=()=>{paused.current=true;setOffline(true);setSaveStatus('Offline — answers saved on this device');};
  const onOnline=()=>{paused.current=false;setOffline(false);void persist(false,true);};
  const onVis=()=>{paused.current=document.hidden||!navigator.onLine;if(navigator.onLine)void persist(document.hidden,false);};
  const onHide=()=>{paused.current=true;void persist(true,false);};
  const onKey=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if(proctored&&(k==='printscreen'||k==='f12'||((e.ctrlKey||e.metaKey)&&['c','v','p','s'].includes(k))))e.preventDefault();};
  window.addEventListener('offline',onOffline);window.addEventListener('online',onOnline);document.addEventListener('visibilitychange',onVis);window.addEventListener('pagehide',onHide);window.addEventListener('keydown',onKey);
  return()=>{clearInterval(tick);if(sync!==null)clearInterval(sync);if(!sent.current&&navigator.onLine)void persist(true,false);window.removeEventListener('offline',onOffline);window.removeEventListener('online',onOnline);document.removeEventListener('visibilitychange',onVis);window.removeEventListener('pagehide',onHide);window.removeEventListener('keydown',onKey);};
 // Event callbacks use current answer refs and serialized saves.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[assessment.session_id,result]);
 useEffect(()=>{try{if(result)localStorage.removeItem(`sca-assessment-${assessment.session_id}`);else localStorage.setItem(`sca-assessment-${assessment.session_id}`,JSON.stringify(answers));}catch{/* Cloud saving is primary. */}},[answers,result,assessment.session_id]);
 useEffect(()=>{if(remaining===0&&!result&&!sent.current){setExpired(true);void submit();}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[remaining,result]);
 const question=assessment.questions[index];
 if(result)return assessment.kind==='module'?<p role="status" className="py-5 text-3xl font-bold">{result.score}%</p>:<AssessmentResultView result={result} expired={expired}/>;
 return <section className="mt-6" aria-label={assessment.title}>
  <header className="sticky top-0 z-20 mb-6 flex flex-wrap items-center justify-between gap-3 border-y bg-background py-4"><span role="status" className={`flex items-center gap-2 text-sm ${saveStatus==='Answer saved'?'text-success':'text-destructive'}`}><CircleCheck size={17}/>{saveStatus}</span><span className="flex items-center gap-2 text-sm"><Clock size={17}/>{remaining===null?'No time limit':`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`}</span></header>
  {offline&&<p className="mb-4 text-sm text-destructive">Your connection was interrupted. Reconnect to save your answers to your account.</p>}
  <div className="grid min-w-0 gap-7 md:grid-cols-[180px_minmax(0,1fr)]"><nav aria-label="Question navigation" className="self-start"><div className="grid grid-cols-5 gap-2">{assessment.questions.map((q,i)=><Button key={q.id} variant={index===i?'default':'outline'} className={`relative h-10 min-w-0 px-0 ${(answers[i]??-1)===-1?'border-destructive':''} ${(answers[i]??-1)===-1&&index!==i?'text-destructive':''}`} onClick={()=>setIndex(i)} aria-label={`Question ${i+1}, ${(answers[i]??-1)>=0?'answered':'unanswered'}`} aria-current={i===index?'step':undefined}>{i+1}{(answers[i]??-1)>=0&&<Check className="absolute right-0.5 top-0.5 size-2.5"/>}</Button>)}</div><p className="mt-4 text-xs text-muted-foreground">{answers.filter(v=>v>=0).length} of {answers.length} answered</p></nav>
  <div className="min-w-0 select-none" onCopy={e=>e.preventDefault()} onPaste={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()}>{question&&<fieldset disabled={busy||remaining===0}><legend className="mb-5 text-lg font-semibold">{index+1}. {contentLabel(question.prompt)}</legend><div className="grid gap-3">{question.options.map((option,i)=><label key={i} className="flex cursor-pointer items-start gap-3 border p-4 text-sm"><input type="radio" className="mt-1 shrink-0 accent-primary" name={question.id} checked={answers[index]===i} onChange={()=>choose(i)}/><span className="min-w-0 break-words">{String.fromCharCode(65+i)}. {optionLabel(option)}</span></label>)}</div></fieldset>}<div className="mt-8 flex justify-between gap-3"><Button variant="outline" size="icon" disabled={index===0||busy} aria-label="Previous question" title="Previous question" onClick={()=>setIndex(i=>i-1)}><ArrowLeft/></Button>{index<answers.length-1?<Button size="icon" disabled={busy} aria-label="Next question" title="Next question" onClick={()=>setIndex(i=>i+1)}><ArrowRight/></Button>:<Button disabled={busy||offline} onClick={()=>setConfirm(true)}>{busy?'Submitting…':'Submit assessment'}<Check/></Button>}</div></div></div>
  {error&&<p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
  <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogTitle>Submit your assessment?</DialogTitle><DialogDescription>You answered {answers.filter(v=>v>=0).length} of {answers.length} questions. Unanswered questions receive no marks. You cannot change your answers after submitting.</DialogDescription><div className="flex gap-3"><Button onClick={()=>void submit()}>Yes, submit<Check/></Button><Button variant="outline" onClick={()=>setConfirm(false)}>No</Button></div></DialogContent></Dialog>
 </section>;
}
