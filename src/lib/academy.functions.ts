import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
import type { AttemptHistory } from './assessment-rules';
import { certificateId, phoneSchema } from './academy-schemas';

export const listPrograms = createServerFn({method:'GET'}).handler(async () => {
  const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
  const client = createClient<Database>(process.env['SUPABASE_URL']!, key, {auth:{persistSession:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(key.startsWith('sb_')&&h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});}}});
  const [programs,exams]=await Promise.all([client.from('programs').select('*').eq('published',true).order('sort_order'),client.rpc('academy_catalog_exam_details')]);
  if(programs.error||exams.error)throw new Error('Unable to load certifications. Please try again.');
  return programs.data.map(p=>{const exam=exams.data.find(q=>q.program_id===p.id);return {...p,exam_time_limit_minutes:exam?exam.time_limit_minutes:60};});
});
export const verifyCertificate = createServerFn({method:'POST'}).inputValidator((input:unknown)=>z.object({value:z.string().max(2048)}).parse(input)).handler(async ({data})=>{
  const id=certificateId(data.value);
  const key=process.env['SUPABASE_PUBLISHABLE_KEY']!;
  const client=createClient<Database>(process.env['SUPABASE_URL']!,key,{auth:{persistSession:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(key.startsWith('sb_')&&h.get('Authorization')===`Bearer ${key}`)h.delete('Authorization');h.set('apikey',key);return fetch(input,{...init,headers:h});}}});
  const {data:rows,error}=await client.rpc('verify_academy_certificate_details',{lookup_id:id});
  if(error)throw new Error('Verification is temporarily unavailable. Please try again.');
  return rows?.[0]??null;
});
export const getAcademyAccount=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const [profile,enrollments,certificates,history]=await Promise.all([context.supabase.from('profiles').select('*').eq('id',context.userId).single(),context.supabase.from('enrollments').select('*, programs(*)').eq('user_id',context.userId).order('enrolled_at',{ascending:false}),context.supabase.from('certificates').select('*').eq('user_id',context.userId),context.supabase.rpc('academy_attempt_history')]);
  if(profile.error||enrollments.error||certificates.error||history.error)throw new Error('Unable to load your Academy account.');
  return {profile:profile.data,enrollments:enrollments.data,certificates:certificates.data,attempts:history.data as unknown as AttemptHistory[]};
});
export const enrollProgram=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({program_id:z.string().uuid()}).parse(input)).handler(async({data,context})=>{
  const {error}=await context.supabase.from('enrollments').insert({user_id:context.userId,program_id:data.program_id});
  if(error&&error.code!=='23505')throw new Error('Unable to enroll in this certification.');
  return {success:true};
});
export const deleteLearningProgram=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({program_id:z.string().uuid()}).parse(input)).handler(async({data,context})=>{
  const {error}=await context.supabase.rpc('delete_learner_program_progress',{target_program:data.program_id});
  if(error)throw new Error('Unable to remove this programme. Please try again.');
  return {success:true};
});
export const updatePhone=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({phone:phoneSchema}).parse(input)).handler(async({data,context})=>{
  const {error}=await context.supabase.from('profiles').update({phone:data.phone||null}).eq('id',context.userId);
  if(error)throw new Error('Unable to save your phone number.');
  return {success:true};
});export const deleteAccount=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({password:z.string().min(1).max(200)}).parse(input)).handler(async({data,context})=>{
  const email=(context.claims as {email?:string}).email;
  if(!email)throw new Error('Unable to confirm your account.');
  const key=process.env['SUPABASE_PUBLISHABLE_KEY']!;
  const check=createClient<Database>(process.env['SUPABASE_URL']!,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:signed,error:pwErr}=await check.auth.signInWithPassword({email,password:data.password});
  if(pwErr||signed.user?.id!==context.userId)throw new Error('Incorrect password. Your account was not deleted.');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const uid=context.userId;
  await supabaseAdmin.from('assessment_sessions').delete().eq('user_id',uid);
  await supabaseAdmin.from('certificates').delete().eq('user_id',uid);
  const {error}=await supabaseAdmin.auth.admin.deleteUser(uid);
  if(error)throw new Error('Unable to delete your account. Please try again.');
  return {success:true};
});

export const restartFreeCourse=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({program_id:z.string().uuid()}).parse(input)).handler(async({data,context})=>{
  const {error}=await context.supabase.rpc('restart_free_course',{target_program:data.program_id});
  if(error)throw new Error(error.message||'Unable to restart this course.');
  return {success:true};
});
