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
 it('a final pass with no retry date never enables a retry',()=>expect(retryReady({passed:true,retry_at:null} as AttemptHistory,submitted)).toBe(false));
 it('pending results cannot enable retry',()=>expect(retryReady({passed:null,retry_at:null} as AttemptHistory,submitted)).toBe(false));
});import { certificationAction } from '@/lib/assessment-rules';
const at=(o:Partial<AttemptHistory>)=>({id:'a',program_id:'p',title:'t',category:'paid',score:80,passed:true,completed_at:'',available_at:'',retry_at:null,attempt_number:1,...o}) as AttemptHistory;
describe('certification card actions',()=>{
 it('paid pass shows Taken and Passed',()=>expect(certificationAction('paid',[at({})])?.kind).toBe('passed'));
 it('paid fail waits 4-week retry',()=>expect(certificationAction('paid',[at({score:50,passed:false,retry_at:'2099-01-01'})])).toMatchObject({kind:'retry',ready:false}));
 it('featured 89% pass can take again after the wait',()=>expect(certificationAction('featured',[at({score:89,retry_at:'2000-01-01'})])).toMatchObject({kind:'again',ready:true}));
 it('featured 89% pass waits before taking again',()=>expect(certificationAction('featured',[at({score:89,retry_at:'2099-01-01'})])).toMatchObject({kind:'again',ready:false}));
 it('featured 90% pass is final',()=>expect(certificationAction('featured',[at({score:90})])?.kind).toBe('passed'));
 it('free pass is Taken and Passed',()=>expect(certificationAction('free',[at({})])?.kind).toBe('passed'));
 it('free fail offers Retry',()=>expect(certificationAction('free',[at({score:40,passed:false,retry_at:'2000-01-01'})])).toMatchObject({kind:'retry',ready:true}));
 it('free allows maximum 2 takes',()=>expect(certificationAction('free',[at({score:40,passed:false}),at({score:40,passed:false})])?.kind).toBe('max'));
});
