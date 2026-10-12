import { z } from 'zod';

export const phoneSchema = z.string().trim().max(30).regex(/^[+\d\s().-]*$/, 'Enter a valid phone number');
export const signupSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required').max(100),
  last_name: z.string().trim().min(1, 'Last name is required').max(100),
  email: z.string().trim().email('Enter a valid email address').max(255),
  country: z.string().trim().min(1, 'Choose your country').max(80),
  dial_code: z.string().regex(/^\+\d{1,4}$/, 'Choose a country code'),
  phone: z.string().trim().min(5, 'Phone number is required').max(20).regex(/^[\d\s().-]+$/, 'Enter a valid phone number'),
  password: z.string().min(8, 'Use at least 8 characters').max(128),
  confirm_password: z.string(),
}).refine(v => v.password === v.confirm_password, { message: 'Passwords do not match', path: ['confirm_password'] });
export const loginSchema = z.object({email:z.string().trim().email().max(255),password:z.string().min(1).max(128)});
export const passwordSchema = z.object({current_password:z.string().min(1, 'Enter your current password'),password:z.string().min(8, 'Use at least 8 characters').max(128)});
export function certificateId(input: string) {
  const value = z.string().trim().min(1, 'Enter a certificate ID or verification link').max(2048).parse(input);
  let id = value;
  if (/^https?:\/\//i.test(value)) {
    const url = new URL(value);
    id = url.searchParams.get('certificate') ?? url.searchParams.get('id') ?? url.pathname.split('/').filter(Boolean).at(-1) ?? '';
  }
  const normalized = id.replace(/\s*-\s*/g, '-').toUpperCase();
  return z.string().max(100).regex(/^(?:\d{28}|SCA-[A-Z0-9]+-\d{4}-\d{5,}|SCA-FREE-\d{4}-[A-F0-9]{32})$/, 'Invalid Code Format').parse(normalized);
}