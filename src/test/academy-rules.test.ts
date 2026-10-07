import { describe,it,expect } from 'vitest';
import { signupSchema, certificateId, passwordSchema } from '@/lib/academy-schemas';
const valid={first_name:'Jane',last_name:'Smith',email:'jane@example.com',phone:'',password:'Password123',confirm_password:'Password123'};
describe('Academy rules',()=>{
 it('allows signup without a phone number',()=>expect(signupSchema.safeParse(valid).success).toBe(true));
 it('requires a first name',()=>expect(signupSchema.safeParse({...valid,first_name:''}).success).toBe(false));
 it('requires a last name',()=>expect(signupSchema.safeParse({...valid,last_name:''}).success).toBe(false));
 it('requires matching password confirmation',()=>expect(signupSchema.safeParse({...valid,confirm_password:'Different123'}).success).toBe(false));
 it('requires the former password for a password change',()=>expect(passwordSchema.safeParse({current_password:'',password:'Password123'}).success).toBe(false));
 it('accepts the stated certificate ID',()=>expect(certificateId('SCA-PFA-2026-00124')).toBe('SCA-PFA-2026-00124'));
 it('extracts certificate IDs from verification links',()=>expect(certificateId('https://academy.example/verify?certificate=SCA-PFA-2026-00124')).toBe('SCA-PFA-2026-00124'));
});