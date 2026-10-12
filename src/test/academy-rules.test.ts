import { describe,it,expect } from 'vitest';
import { signupSchema, certificateId, passwordSchema } from '@/lib/academy-schemas';
import { defaultDashboardView } from '@/lib/dashboard-view';
import { isRecordedAssessment } from '@/lib/free-course-rules';
const valid={first_name:'Jane',last_name:'Smith',email:'jane@example.com',country:'Nigeria',dial_code:'+234',phone:'8012345678',password:'Password123',confirm_password:'Password123'};
describe('Academy rules',()=>{
 it('accepts the six-digit CHTP starting serial',()=>expect(certificateId('SCA-CHTP-2026-001112')).toBe('SCA-CHTP-2026-001112'));
 it('accepts the next shared serial for CTSPS in the next year',()=>expect(certificateId('SCA-CTSPS-2027-001113')).toBe('SCA-CTSPS-2027-001113'));
 it('accepts serial growth beyond six digits',()=>expect(certificateId('SCA-CFPA-2027-1000000')).toBe('SCA-CFPA-2027-1000000'));

 it('accepts signup with country and phone',()=>expect(signupSchema.safeParse(valid).success).toBe(true));
 it('requires a phone number',()=>expect(signupSchema.safeParse({...valid,phone:''}).success).toBe(false));
 it('requires a country',()=>expect(signupSchema.safeParse({...valid,country:''}).success).toBe(false));
 it('requires a first name',()=>expect(signupSchema.safeParse({...valid,first_name:''}).success).toBe(false));
 it('requires a last name',()=>expect(signupSchema.safeParse({...valid,last_name:''}).success).toBe(false));
 it('requires matching password confirmation',()=>expect(signupSchema.safeParse({...valid,confirm_password:'Different123'}).success).toBe(false));
 it('requires the former password for a password change',()=>expect(passwordSchema.safeParse({current_password:'',password:'Password123'}).success).toBe(false));
 it('accepts the stated certificate ID',()=>expect(certificateId('SCA-PFA-2026-00124')).toBe('SCA-PFA-2026-00124'));
 it('accepts a 28 digit free certificate identifier without number conversion',()=>expect(certificateId('7391846205837164928501746392')).toBe('7391846205837164928501746392'));
 it('normalizes spaces around professional certificate separators',()=>expect(certificateId('SCA-PFA -2026 -00124')).toBe('SCA-PFA-2026-00124'));
 it('extracts certificate IDs from verification links',()=>expect(certificateId('https://academy.example/verify?certificate=SCA-PFA-2026-00124')).toBe('SCA-PFA-2026-00124'));
 it('rejects malformed codes before certificate lookup',()=>{for(const value of ['AAAAAAAA','SCA-PFA-2026','SCA-PFA-2026-123','12345678','SCA-PFA-2026-00!24','739184620583716492850174639']) expect(()=>certificateId(value)).toThrow();});
 it('allows a correctly formatted unknown code to reach certificate lookup',()=>expect(certificateId('SCA-PFA-2026-99999')).toBe('SCA-PFA-2026-99999'));
 it('preserves legacy issued free certificate verification',()=>expect(certificateId('SCA-FREE-2026-AABBCCDDEEFF00112233445566778899')).toBe('SCA-FREE-2026-AABBCCDDEEFF00112233445566778899'));
});
describe('Academy assessment records',()=>{
 it('does not record a module quiz result',()=>expect(isRecordedAssessment('module')).toBe(false));
 it('records a final examination result',()=>expect(isRecordedAssessment('final')).toBe(true));
});
describe('Academy dashboard default section',()=>{
 it('shows Available Certifications when nothing has been enrolled in',()=>expect(defaultDashboardView(0)).toBe('available'));
 it('shows My Learning once a course has been enrolled in',()=>expect(defaultDashboardView(1)).toBe('my'));
 it('keeps My Learning for a learner with many enrollments',()=>expect(defaultDashboardView(3)).toBe('my'));
 it('honours an explicitly opened section with no enrollments',()=>expect(defaultDashboardView(0,'profile')).toBe('profile'));
 it('honours an explicitly opened section with enrollments',()=>expect(defaultDashboardView(2,'available')).toBe('available'));
});
