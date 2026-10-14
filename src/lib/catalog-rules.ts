export type FeeFilter = 'all' | 'free' | 'paid';
export function matchesFee(fee: number, filter: FeeFilter) {
  return filter === 'all' || (filter === 'free' ? fee === 0 : fee > 0);
}
export function formatFee(fee: number) {
  return fee === 0 ? 'Free' : `₦${fee.toLocaleString('en-NG')}`;
}
export function starPortions(fill: number) {
  return Array.from({ length: 5 }, (_, i) => Math.max(0, Math.min(1, fill - i)));
}
export function qualification(score: number, pass: number, distinction: number) {
  if (score > distinction) return 'distinction';
  return score >= pass ? 'certified' : 'not-qualified';
}
/** Online payments are not live yet; while false every published course is open to signed-in learners. */
export const PAYMENTS_ENABLED = false;
export function isCourseLocked(feeNgn: number, hasPaid: boolean, paymentsEnabled = PAYMENTS_ENABLED) {
  return paymentsEnabled && feeNgn > 0 && !hasPaid;
}
export type ExamOffering = { fee_ngn:number; catalog_section:string; exam_time_limit_minutes?:number|null; distinction_deadline?:string|null };
export function examDetails(program:ExamOffering) {
  const minutes=program.exam_time_limit_minutes===undefined?60:program.exam_time_limit_minutes;
  return { questions:50, minutes, pass:70, distinction:program.catalog_section==='featured'?90:null };
}
export function formatExamTime(minutes:number|null) {
  if(minutes===null)return 'No time limit';
  return minutes%60===0?`${minutes/60}hr`:`${minutes} min`;
}
/** Opening checkout is never proof of payment; the provider must confirm success. */
export function enrollmentStep(program:ExamOffering,paymentsEnabled=PAYMENTS_ENABLED):'payment'|'enroll' {
  return paymentsEnabled&&(program.fee_ngn>0||program.catalog_section==='featured')?'payment':'enroll';
}
