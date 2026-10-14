import { Link,useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { restartFreeCourse } from '@/lib/academy.functions';
import { RetryWaitDialog } from './retry-wait';
import { Award,Clock,ArrowUpRight,BarChart3,Briefcase,ChartNoAxesCombined,Users,Target,Lightbulb,ListChecks,Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Tables } from '@/integrations/supabase/types';
import { Rating } from './rating';
import { formatFee } from '@/lib/catalog-rules';
import { useState } from 'react';
import { certificationAction,type AttemptHistory } from '@/lib/assessment-rules';
export type Program=Tables<'programs'>&{exam_minutes?:number|null};
export const isExamOnly=(p:Program)=>p.catalog_section==='featured'||p.fee_ngn>0;
export function ExamMeta({program:p}:{program:Program}){if(!isExamOnly(p))return null;return <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-normal text-muted-foreground"><span className="flex items-center gap-1.5"><ListChecks size={14}/>50 questions</span>{p.exam_minutes?<span className="flex items-center gap-1.5"><Timer size={14}/>{p.exam_minutes%60===0?`${p.exam_minutes/60}hr`:`${p.exam_minutes} min`}</span>:null}</p>;}
const icons:Record<string,typeof Award>={Finance:ChartNoAxesCombined,Management:Users,Technology:BarChart3,Marketing:Target,Business:Lightbulb,'Career development & Professional Growth':Users,'Business & Entrepreneurship':Lightbulb,'IT & Technological Skills':BarChart3,'Personal Development & Mindset':Target};
export function ProgramCard({program:p,onEnroll,enrolled=false,attempts}:{program:Program;onEnroll?:((p:Program)=>void)|undefined;enrolled?:boolean;attempts?:AttemptHistory[]|undefined}){const Icon=icons[p.category]??Briefcase;
return <article className="program-card group"><div className={`program-art ${p.catalog_section==='program'?'art-marketing':p.category==='Finance'?'art-technology':'art-management'}`}><Icon className="program-art-icon" strokeWidth={1.3}/><span className="art-label">SIGNAL CONNECT AFRICA<br/>ACADEMY</span></div><div className="p-6"><p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-primary"><Award size={14}/>{p.certification_type}</p><h3 className="text-xl font-bold leading-snug">{p.title}</h3><Rating rating={p.rating} fill={p.star_fill} count={p.participant_label}/>{p.description&&<p className="mt-3 text-sm leading-relaxed text-muted-foreground">{p.description}</p>}<div className="mt-5 flex items-start gap-2 border-t pt-4 text-xs leading-relaxed text-muted-foreground"><Clock size={14} className="mt-0.5 shrink-0"/><div><span>{p.duration}</span><ExamMeta program={p}/></div></div>{p.catalog_section==='program'&&<p className="mt-3 text-xs leading-relaxed text-muted-foreground">Category: {p.category}</p>}<strong className="mt-5 block text-lg text-primary">{formatFee(p.fee_ngn)}</strong><ProgramAction program={p} onEnroll={onEnroll} enrolled={enrolled} attempts={attempts}/></div></article>;
}
export function ProgramAction({program,onEnroll,enrolled=false,attempts=[]}:{program:Program;onEnroll?:((p:Program)=>void)|undefined;enrolled?:boolean;attempts?:AttemptHistory[]|undefined}) {
 const [wait,setWait]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState('');const navigate=useNavigate();const qc=useQueryClient();
 const mine=attempts.filter(a=>a.program_id===program.id);
 const category=program.catalog_section==='featured'?'featured':program.fee_ngn>0?'paid':'free';
 const act=onEnroll?certificationAction(category,mine):null;
 const cls="mt-5 w-full justify-between";
 if(act){
  if(act.kind==='passed')return <Button asChild variant="outline" className={cls}><Link to="/dashboard" search={{view:'certificates'}}>Taken and Passed<ArrowUpRight/></Link></Button>;
  if(act.kind==='awaiting')return <Button asChild variant="outline" className={cls}><Link to="/dashboard" search={{view:'certificates'}}>Awaiting result<ArrowUpRight/></Link></Button>;
  if(act.kind==='max')return <Button asChild variant="outline" className={cls}><Link to="/dashboard" search={{view:'certificates'}}>Maximum 2 attempts used<ArrowUpRight/></Link></Button>;
  const label=act.kind==='retry'?'Retry':'Take Certification again';
  if(act.ready&&category==='free')return <><Button className={cls} disabled={busy} onClick={async()=>{setBusy(true);setErr('');try{await restartFreeCourse({data:{program_id:program.id}});await qc.invalidateQueries();navigate({to:'/learn/$programId',params:{programId:program.id}});}catch(e){setErr(e instanceof Error?e.message:'Unable to restart.');}finally{setBusy(false);}}}>{busy?'Restarting…':label}<ArrowUpRight/></Button>{err&&<p role="alert" className="mt-2 text-xs text-destructive">{err}</p>}</>;
  if(act.ready)return <Button asChild className={cls}><Link to="/learn/$programId" params={{programId:program.id}}>{label}<ArrowUpRight/></Link></Button>;
  return <><Button variant="outline" className={cls} onClick={()=>setWait(true)}>{label}<ArrowUpRight/></Button><RetryWaitDialog open={wait} onOpenChange={setWait} category={category} retryAt={act.retry_at}/></>;
 }
 return onEnroll?<Button variant="outline" className={cls} onClick={()=>onEnroll(program)}>{enrolled?'Go to My Learning':'Explore Certification'}<ArrowUpRight/></Button>:<Button asChild variant="outline" className={cls}><Link to="/auth" search={{mode:'login',program:program.id}}>Explore Certification<ArrowUpRight/></Link></Button>;
}
