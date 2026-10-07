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
  if (score >= distinction) return 'distinction';
  return score >= pass ? 'certified' : 'not-qualified';
}