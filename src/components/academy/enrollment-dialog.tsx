import { useState } from 'react';
import { ArrowUpRight, ArrowLeft, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { enrollmentStep, examDetails, formatFee } from '@/lib/catalog-rules';
import type { Program } from './program-card';

export function EnrollmentDialog({program,onClose,onEnroll,busy}:{program:Program;onClose:()=>void;onEnroll:()=>Promise<void>;busy:boolean}) {
  const [step,setStep]=useState<'details'|'payment'>('details');
  const examOnly=program.fee_ngn>0||program.catalog_section==='featured';
  const details=examDetails(program);
  const deadline=program.catalog_section==='featured'?(program.distinction_deadline??'2027-01-15'):null;
  const date=deadline?new Date(`${deadline}T00:00:00`).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):null;
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
    {step==='payment'?<>
      <DialogTitle>Proceed to payment</DialogTitle>
      <DialogDescription className="sr-only">Payment for {program.title}</DialogDescription>
      <p className="py-4 text-2xl font-semibold text-primary">{formatFee(program.fee_ngn)}</p>
      <p className="text-xs italic text-muted-foreground">External processing fees may apply.</p>
      <p role="status" className="text-sm text-muted-foreground">Payments are not available yet. You have not been enrolled.</p>
      <div className="flex items-center justify-between gap-3"><Button variant="ghost" onClick={()=>setStep('details')}><ArrowLeft/>Back</Button><Button disabled><CreditCard/>Pay</Button></div>
    </>:<>
      <DialogTitle>{program.title}</DialogTitle>
      <DialogDescription>{program.description}</DialogDescription>
      <p className="text-sm">{program.certification_type} · {program.duration}</p>
      <p className="text-lg font-semibold text-primary">{formatFee(program.fee_ngn)}</p>
      {examOnly&&<>
        <dl className="space-y-2 border-y py-4 text-sm"><Detail label="Total Questions" value={details.questions}/><Detail label="Time Allowed" value={details.minutes===null?'No time limit':`${details.minutes} minutes`}/><Detail label="Passing Score" value={`${details.pass}%`}/>{details.distinction!==null&&<Detail label="Excellence Distinction" value={`${details.distinction}%`}/>}</dl>
        <div className="space-y-3 text-sm leading-relaxed"><p><span className="font-medium">Timer:</span> Starts when you begin the examination.</p><p><span className="font-medium">Submission:</span> Your answers will be submitted automatically when the timer expires.</p><p>Enroll and pay now, then take your examination whenever you're ready.{date&&<> Please ensure you take your assessment on or before {date}.</>}</p></div>
      </>}
      <Button disabled={busy} onClick={()=>{if(enrollmentStep(program)==='payment'){setStep('payment');return;}void onEnroll();}}>{busy?'Enrolling…':'Enroll in Certification'}<ArrowUpRight/></Button>
    </>}
  </DialogContent></Dialog>;
}
function Detail({label,value}:{label:string;value:string|number}) {return <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><dt>{label}:</dt><dd className="font-medium">{value}</dd></div>;}