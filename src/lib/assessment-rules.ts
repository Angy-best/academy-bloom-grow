import type { CertificateData } from '@/components/academy/certificate';
export type AssessmentCategory = 'free' | 'paid' | 'featured';
export type AssessmentResult = { score: number|null; passed: boolean|null; certificate: CertificateData|null; available_at?: string; retry_at?: string|null; category: AssessmentCategory };
export type AttemptHistory = { id:string; program_id:string; title:string; category:AssessmentCategory; score:number|null; passed:boolean|null; completed_at:string; available_at:string; retry_at:string|null; attempt_number:number };
export const RESULT_DELAY_DAYS = 3;
export const RETAKE_DAYS = { free:14, paid:28, featured:7 } as const;
export function scoreAnswers(correct:number,total:number) { return total>0 ? Math.floor(correct*100/total) : 0; }
export function resultRelease(category:AssessmentCategory,submitted:number) { return submitted+(category==='free'?0:RESULT_DELAY_DAYS*86400000); }
export function retryDate(category:AssessmentCategory,release:number) { return release+RETAKE_DAYS[category]*86400000; }
export function retryReady(attempt:AttemptHistory|undefined,now=Date.now()) { return !attempt || (attempt.passed===false && !!attempt.retry_at && Date.parse(attempt.retry_at)<=now); }
export const displayDate = (value:string) => new Date(value).toLocaleString('en-GB',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});