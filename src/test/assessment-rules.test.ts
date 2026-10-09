import { describe,it,expect } from 'vitest';
import { resultRelease,retryDate,retryReady,scoreAnswers,type AttemptHistory } from '@/lib/assessment-rules';
const submitted=Date.parse('2026-10-09T21:00:00Z');
describe('Assessment result and retry rules',()=>{
 it('free results are immediate',()=>expect(resultRelease('free',submitted)).toBe(submitted));
 it.each(['paid','featured'] as const)('%s results release exactly 3 days later',category=>expect(new Date(resultRelease(category,submitted)).toISOString()).toBe('2026-10-12T21:00:00.000Z'));
 it('free failures retry in 2 weeks',()=>expect(new Date(retryDate('free',submitted)).toISOString()).toBe('2026-10-23T21:00:00.000Z'));
 it('paid failures retry 4 weeks after result release',()=>expect(new Date(retryDate('paid',resultRelease('paid',submitted))).toISOString()).toBe('2026-11-09T21:00:00.000Z'));
 it('featured failures retry 1 week after result release',()=>expect(new Date(retryDate('featured',resultRelease('featured',submitted))).toISOString()).toBe('2026-10-19T21:00:00.000Z'));
 it('unanswered questions get zero marks rather than shrinking the denominator',()=>expect(scoreAnswers(1,50)).toBe(2));
 it('all unanswered scores zero',()=>expect(scoreAnswers(0,50)).toBe(0));
 it('retry opens at the deadline but not a millisecond before',()=>{const a={passed:false,retry_at:'2026-10-23T21:00:00Z'} as AttemptHistory;expect(retryReady(a,Date.parse(a.retry_at??'')-1)).toBe(false);expect(retryReady(a,Date.parse(a.retry_at??''))).toBe(true);});
 it('a pass never enables a retry',()=>expect(retryReady({passed:true,retry_at:'2020-01-01'} as AttemptHistory,submitted)).toBe(false));
 it('pending results cannot enable retry',()=>expect(retryReady({passed:null,retry_at:null} as AttemptHistory,submitted)).toBe(false));
});