import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { isCourseLocked } from './catalog-rules';
import { isFreeCourse, type Assessment } from './free-course-rules';
import type { CertificateData } from '@/components/academy/certificate';
import type { AssessmentResult } from './assessment-rules';

/** Signed-in learners can open any published course; paid ones lock once payments go live. */
export const getCourseLessons = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ programId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: program, error } = await context.supabase.from('programs').select('id,title,description,fee_ngn,certification_type,catalog_section').eq('id', data.programId).eq('published', true).is('deleted_at', null).maybeSingle();
    if (error) throw new Error('Unable to load this course.');
    if (!program) return null;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    await supabaseAdmin.rpc('submit_expired_assessments_for', { target_user: context.userId });
    const {data: mode}=await supabaseAdmin.rpc('current_payment_mode');
    const { data: paid, error: paymentError } = await supabaseAdmin.from('payments').select('id').eq('program_id', program.id).eq('user_id', context.userId).eq('status', 'paid').eq('mode',mode??'test');
    if (paymentError) throw new Error('Unable to confirm course access.');
    const paymentIds = (paid ?? []).map(p => p.id);
    let unusedPayment = false;
    if (paymentIds.length) {
      const [sessions, attempts] = await Promise.all([
        supabaseAdmin.from('assessment_sessions').select('payment_id').in('payment_id', paymentIds),
        supabaseAdmin.from('quiz_attempts').select('payment_id').in('payment_id', paymentIds),
      ]);
      if (sessions.error || attempts.error) throw new Error('Unable to confirm course access.');
      const used = new Set([...(sessions.data ?? []), ...(attempts.data ?? [])].map(p => p.payment_id));
      unusedPayment = paymentIds.some(id => !used.has(id));
    }
    const {data:active}=await supabaseAdmin.from('assessment_sessions').select('id,quizzes!inner(program_id)').eq('user_id',context.userId).eq('quizzes.program_id',program.id).is('attempt_id',null).limit(1);
    if (isCourseLocked(program.fee_ngn, unusedPayment || (active?.length??0)>0)) return { program, locked: true as const, modules: [], quizzes: [], completedLessons: [] as string[], completedModuleQuizzes: [] as string[], moduleQuizResults: [] as {quiz_id:string;score:number|null}[], attempts: [] as {quiz_id:string;score:number;passed:boolean}[] };
    const { data: mods, error: modErr } = await supabaseAdmin.from('course_modules').select('id,title,introduction,source_references,sort_order,course_lessons(id,title,content_type,body,file_path,file_name,sort_order)').eq('program_id', program.id).order('sort_order');
    if (modErr) throw new Error('Unable to load lessons.');
    const modules = await Promise.all((mods ?? []).map(async m => ({
       id: m.id, title: m.title, introduction: m.introduction, references: z.array(z.object({title:z.string(),url:z.string().url()})).safeParse(m.source_references).data ?? [],
      lessons: await Promise.all([...m.course_lessons].sort((a, b) => a.sort_order - b.sort_order).map(async l => {
        let url: string | null = null;
        if (l.file_path) { const { data: s } = await supabaseAdmin.storage.from('course-materials').createSignedUrl(l.file_path, 3600); url = s?.signedUrl ?? null; }
        return { id: l.id, title: l.title, content_type: l.content_type, body: l.body, file_name: l.file_name, url };
      })),
    })));
    const free = isFreeCourse(program.fee_ngn, program.catalog_section);
    const [quizzes, progress, moduleQuizProgress, attempts] = await Promise.all([
      supabaseAdmin.from('quizzes').select('id,title,kind,module_id,pass_mark,time_limit_minutes').eq('program_id', program.id).in('kind', free ? ['module','final'] : ['final']),
      context.supabase.from('lesson_progress').select('lesson_id').eq('user_id', context.userId),
      context.supabase.from('module_quiz_progress').select('quiz_id,score').eq('user_id', context.userId),
      context.supabase.from('quiz_attempts').select('quiz_id,score,score_exact,passed').eq('user_id', context.userId).order('completed_at', {ascending:false}),
    ]);
    if (quizzes.error || progress.error || moduleQuizProgress.error || attempts.error) throw new Error('Unable to load your course progress.');
    return { program, locked: false as const, hasActiveSession: (active?.length ?? 0) > 0, modules, quizzes: quizzes.data ?? [], completedLessons: (progress.data ?? []).map(l=>l.lesson_id), completedModuleQuizzes: (moduleQuizProgress.data ?? []).map(q=>q.quiz_id), moduleQuizResults: moduleQuizProgress.data ?? [], attempts: (attempts.data ?? []).filter(a=>(quizzes.data ?? []).some(q=>q.id===a.quiz_id&&q.kind==='final')).map(({quiz_id,score,score_exact,passed})=>({quiz_id,score:score_exact??score,passed})) };
  });

export const completeLesson = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((i:unknown)=>z.object({lessonId:z.string().uuid()}).parse(i)).handler(async({data,context})=>{
 const {error}=await context.supabase.rpc('complete_academy_lesson',{target_lesson:data.lessonId}); if(error)throw new Error(error.message); return {ok:true};
});
export const startAssessment = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((i:unknown)=>z.object({quizId:z.string().uuid()}).parse(i)).handler(async({data,context})=>{
 const {data:result,error}=await context.supabase.rpc('start_academy_assessment',{target_quiz:data.quizId}); if(error)throw new Error(error.message); return result as unknown as Assessment;
});
export const submitAssessment = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((i:unknown)=>z.object({sessionId:z.string().uuid(),answers:z.array(z.number().int().min(-1).max(255)).min(1).max(50),texts:z.array(z.string().max(1000)).max(50).default([])}).parse(i)).handler(async({data,context})=>{
 const {data:result,error}=await context.supabase.rpc('submit_academy_assessment',{target_session:data.sessionId,answers:data.answers,answer_texts:data.texts}); if(error)throw new Error(error.message); return result as unknown as AssessmentResult;
});
export const saveAssessmentAnswers=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((i:unknown)=>z.object({sessionId:z.string().uuid(),answers:z.array(z.number().int().min(-1).max(255)).min(1).max(50),texts:z.array(z.string().max(1000)).max(50).default([]),pause:z.boolean().default(false),interrupted:z.boolean().default(false)}).parse(i)).handler(async({data,context})=>{
 const {data:result,error}=await context.supabase.rpc('save_academy_answers',{target_session:data.sessionId,answer_values:data.answers,pause_session:data.pause,report_interruption:data.interrupted,text_values:data.texts});if(error)throw new Error(error.message);return result as unknown as {remaining_seconds:number|null;saved:boolean};
});
