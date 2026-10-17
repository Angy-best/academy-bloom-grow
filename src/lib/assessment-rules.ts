import type { CertificateData } from '@/components/academy/certificate';
export type AssessmentCategory = 'free' | 'paid' | 'featured';
export type AssessmentResult = { score: number|null; passed: boolean|null; certificate: CertificateData|null; available_at?: string; retry_at?: string|null; category: AssessmentCategory };
export type AttemptHistory = { id:string; program_id:string; title:string; category:AssessmentCategory; score:number|null; passed:boolean|null; completed_at:string; available_at:string; retry_at:string|null; attempt_number:number };
export const RESULT_DELAY_DAYS = 3;
export const RETAKE_DAYS = { free:14, paid:28, featured:7 } as const;
/** Round only the final displayed percentage; keep raw marking precision intact. */
export function roundScore(score:number|null) { return score===null ? null : Math.round(score); }
export function scoreAnswers(correct:number,total:number) { return total>0 ? Math.round(correct*100/total) : 0; }
export function resultRelease(category:AssessmentCategory,submitted:number) { return submitted+(category==='free'?0:RESULT_DELAY_DAYS*86400000); }
export function retryDate(category:AssessmentCategory,release:number) { return release+RETAKE_DAYS[category]*86400000; }
export function retryReady(attempt:AttemptHistory|undefined,now=Date.now()) { return !attempt || (attempt.passed!==null && !!attempt.retry_at && Date.parse(attempt.retry_at)<=now); }
export const displayDate = (value:string) => new Date(value).toLocaleString('en-GB',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});export const FREE_MAX_ATTEMPTS = 2;
export type CardAction = { kind:'passed'|'again'|'retry'|'awaiting'|'max'; ready:boolean; retry_at:string|null } | null;
/** attempts: this programme's attempts, newest first. */
export function certificationAction(category:AssessmentCategory, attempts:AttemptHistory[], now=Date.now()):CardAction {
  const last=attempts[0]; if(!last) return null;
  if(last.score===null) return {kind:'awaiting',ready:false,retry_at:null};
  if(category==='free'){
    if(attempts.some(a=>a.passed)) return {kind:'passed',ready:true,retry_at:null};
    if(attempts.length>=FREE_MAX_ATTEMPTS) return {kind:'max',ready:false,retry_at:null};
    return {kind:'retry',ready:retryReady(last,now),retry_at:last.retry_at};
  }
  if(last.passed) return category==='featured'&&last.score<90?{kind:'again',ready:!last.retry_at||Date.parse(last.retry_at)<=now,retry_at:last.retry_at}:{kind:'passed',ready:true,retry_at:null};
  return {kind:'retry',ready:retryReady(last,now),retry_at:last.retry_at};
}
