import { describe, it, expect } from 'vitest';
import catalog from './fixtures/catalog.json';
import { matchesFee, starPortions, qualification, examDetails, formatExamTime, enrollmentStep } from '@/lib/catalog-rules';

describe('Academy catalog rules',()=>{
 it('All includes all nine published offerings',()=>expect(catalog.filter(p=>matchesFee(p.fee_ngn,'all')).length).toBe(9));
 it('Free includes five zero-fee programs only',()=>expect(catalog.filter(p=>matchesFee(p.fee_ngn,'free')).map(p=>p.catalog_section)).toEqual(Array(5).fill('program')));
 it('Paid includes the featured assessment and three certifications',()=>expect(catalog.filter(p=>matchesFee(p.fee_ngn,'paid')).map(p=>p.catalog_section)).toEqual(['featured','certification','certification','certification']));
 it.each([
  [1,150000,4.85,117],[2,360000,4,120],[3,250000,4.9,334],[4,320000,4.5,556],
  [5,0,4.6,1100],[6,0,4.1,850000],[7,0,4.6,650000],[8,0,4.2,734000],[9,0,4.9,250000],
 ])('offering %i has the specified fee, rating and participant count',(order,fee,rating,count)=>{
  const p=catalog.find(p=>p.sort_order===order);expect(p?.fee_ngn).toBe(fee);expect(p?.rating).toBe(rating);expect(p?.participant_count).toBe(count);
 });
 it('the featured rating uses four full stars and one half star',()=>expect(starPortions(catalog[0]?.star_fill??0)).toEqual([1,1,1,1,0.5]));
 it('70 percent earns a certificate and 69 does not',()=>{const p=catalog[0];expect(p?.pass_score).toBe(70);expect(qualification(70,p?.pass_score??0,p?.distinction_score??0)).toBe('certified');expect(qualification(69,p?.pass_score??0,p?.distinction_score??0)).toBe('not-qualified');});
 it('above 90 percent earns excellence distinction; 90 earns professional certification',()=>{const p=catalog[0];expect(p?.distinction_score).toBe(90);expect(qualification(91,p?.pass_score??0,p?.distinction_score??0)).toBe('distinction');expect(qualification(90,p?.pass_score??0,p?.distinction_score??0)).toBe('certified');});
 it('limits featured eligibility to the six specified countries',()=>expect(catalog[0]?.eligible_countries).toEqual(['Nigeria','Ghana','Kenya','South Africa','Egypt','Senegal']));
 it.each(catalog.filter(p=>p.catalog_section==='program'))('$title has five modules and 25 lessons',p=>{expect(p.modules).toBe(5);expect(p.lessons).toBe(25);});
 it('stores all five distinction rewards including the exact HP device',()=>expect(catalog[0]?.distinction_rewards).toEqual(['Full refund of the certification fee','One HP device: HP ProBook 11 x360 Touchscreen, Intel Celeron, 4GB RAM, 128GB SSD, Windows 10 Pro.','1 Month Premium Membership','A professional certification','SCA Badge of Honour']));
 it('sets excellence distinction deadline to January 15, 2027',()=>expect(catalog[0]?.distinction_deadline).toBe('2027-01-15'));
});
import { isCourseLocked } from '@/lib/catalog-rules';
describe('course access', () => {
  it('opens every course while payments are off', () => { expect(isCourseLocked(150000, false, false)).toBe(false); });
  it('locks unpaid paid courses once payments are on', () => { expect(isCourseLocked(150000, false, true)).toBe(true); });
  it('keeps free courses open once payments are on', () => { expect(isCourseLocked(0, false, true)).toBe(false); });
  it('opens paid courses after payment', () => { expect(isCourseLocked(150000, true, true)).toBe(false); });
});
describe('enrollment exam details',()=>{
 const paid={fee_ngn:320000,catalog_section:'certification'};
 it('paid and featured exams advertise 50 questions',()=>{expect(examDetails(paid).questions).toBe(50);expect(examDetails({...paid,catalog_section:'featured'}).questions).toBe(50);});
 it('defaults to 60 minutes and reflects an admin-selected duration',()=>{expect(examDetails(paid).minutes).toBe(60);expect(examDetails({...paid,exam_time_limit_minutes:90}).minutes).toBe(90);expect(formatExamTime(60)).toBe('1hr');expect(formatExamTime(90)).toBe('90 min');});
 it('shows 70 percent passing and featured-only 90 percent distinction',()=>{expect(examDetails(paid).pass).toBe(70);expect(examDetails(paid).distinction).toBeNull();expect(examDetails({...paid,catalog_section:'featured'}).distinction).toBe(90);});
 it('routes paid enrollment to payment only after payments are activated',()=>{expect(enrollmentStep(paid,false)).toBe('enroll');expect(enrollmentStep(paid,true)).toBe('payment');expect(enrollmentStep({...paid,catalog_section:'featured'},true)).toBe('payment');});
 it('keeps free enrollment direct when payments are activated',()=>expect(enrollmentStep({fee_ngn:0,catalog_section:'program'},true)).toBe('enroll'));
});
