import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/integrations/supabase/types';
import { z } from 'zod';
import { createResponsesCall } from './ai/responses.server';
type DB = SupabaseClient<Database>;
const question = z.object({ prompt: z.string(), options: z.array(z.string()), correct_index: z.number() });
const outlineSchema = z.object({ modules: z.array(z.object({ title: z.string(), focus: z.string(), sources: z.array(z.object({ title: z.string(), url: z.string() })) })) });
const moduleSchema = z.object({ title: z.string(), introduction: z.string(), lessons: z.array(z.object({ title: z.string(), body: z.string() })), references: z.array(z.object({ title: z.string(), url: z.string() })), questions: z.array(question) });
const finalSchema = z.object({ questions: z.array(question) });
const instructions = `You are an expert professional course author for Signal Connect Africa Academy. Write original educational explanations, never copied source text. The exact title determines the subject. Use authoritative textbooks, universities, professional institutions, government guidance or industry standards. Do not invent facts or sources. Use clear moderate professional difficulty, practical examples and scenarios relevant to African professionals without excluding other regions. Each lesson must genuinely teach useful skills with explanations, terminology, a worked example, an application and a short reflective exercise. Never use placeholders, empty content or repeat material under another heading. Questions have four plausible distinct options and one correct answer indexed 0-3. Include application, scenarios, judgment and reasoning, not only definitions.`;
const sourceHints = (title: string) => /cyber|secuity/i.test(title) ? 'CISA Secure Our World (https://www.cisa.gov/secure-our-world), NIST Cybersecurity Framework (https://www.nist.gov/cyberframework)' : /entre/i.test(title) ? 'US SBA business guide (https://www.sba.gov/business-guide), OpenStax Entrepreneurship (https://openstax.org/details/books/entrepreneurship)' : /career/i.test(title) ? 'Harvard Mignone Center for Career Success (https://careerservices.fas.harvard.edu/), MIT Career Advising (https://capd.mit.edu/)' : 'OpenStax Principles of Management (https://openstax.org/details/books/principles-management), Center for Creative Leadership (https://www.ccl.org/), Wharton executive education (https://executiveeducation.wharton.upenn.edu/)';
export async function queueCurriculum(db: DB, programId: string) {
 const { data: modules } = await db.from('course_modules').select('id').eq('program_id', programId).limit(1);
 if (modules?.length) return;
 const { error } = await db.from('curriculum_jobs').upsert({ program_id: programId }, { onConflict: 'program_id', ignoreDuplicates: true });
 if (error) throw new Error('Course saved, but preparation could not be queued.');
}
function validateQuestions(questions: z.infer<typeof question>[], count: number) {
 if (questions.length !== count || questions.some(q => q.options.length !== 4 || new Set(q.options).size !== 4 || !Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index > 3 || !q.prompt.trim()) || new Set(questions.map(q => q.prompt.toLowerCase().trim())).size !== count) throw new Error('Generated assessment did not meet the question requirements.');
}
export async function processCurriculum(db: DB, programId: string | undefined, apiKey: string) {
 const { data: jobs, error: claimError } = await db.rpc('claim_curriculum_job', { ...(programId ? { target_program: programId } : {}) });
 if (claimError) throw new Error('Unable to start course preparation.');
 const job = jobs?.[0]; if (!job) return { status: 'idle', step: 0 };
 try {
  const { data: program } = await db.from('programs').select('title,fee_ngn,catalog_section,deleted_at').eq('id', job.program_id).single();
  if (!program || program.deleted_at || program.fee_ngn !== 0 || program.catalog_section === 'featured') throw new Error('Only free courses can use this curriculum.');
  if (!apiKey) throw new Error('AI course preparation is not configured.');
  const request = new Request('https://academy.internal/curriculum');
  const config = { baseURL: 'https://ai.gateway.lovable.dev/v1', apiKey, model: 'openai/gpt-6-astra' };
  let payload: Json;
  if (job.step === 0) {
   const call = createResponsesCall(request, config, [{ role: 'user', content: `Design a complete course specifically for "${program.title}". Return exactly 5 progressive distinct modules, each with a title, focus and 2-3 reliable HTTPS references. These sources are starting points: ${sourceHints(program.title)}. Each module will have five substantial lessons and a five-question quiz. The final has 50 original questions. Do not repeat unrelated generic modules.` }], instructions, outlineSchema);
   const outline = await call.result.output; if (!outline || outline.modules.length !== 5) throw new Error('Course outline must contain five modules.');
   const { error } = await db.from('curriculum_jobs').update({ outline: outline as Json, step: 1, status: 'queued', lease_until: null }).eq('id', job.id).eq('status', 'running');
   if (error) throw new Error('Unable to save the course outline.');
   return { status: 'queued', step: 1 };
  }
  const outline = outlineSchema.parse(job.outline);
  const { data: existing } = await db.from('course_modules').select('title,course_lessons(title,body),quizzes(quiz_questions(prompt))').eq('program_id', job.program_id).order('sort_order');
  if (job.step <= 5) {
   const module = outline.modules[job.step - 1]; if (!module) throw new Error('Module outline missing.');
   const call = createResponsesCall(request, config, [{ role: 'user', content: `Course: ${program.title}. Complete outline: ${JSON.stringify(outline)}. Write Module ${job.step}: ${JSON.stringify(module)}. Return a short introduction, exactly 5 lessons with 350-500 words of real reading content EACH, 2-3 references with HTTPS URLs, and exactly 5 MCQs drawn ONLY from the lessons. Increase difficulty gradually. Previously covered lesson titles: ${JSON.stringify(existing?.flatMap(m => m.course_lessons.map(l => l.title)) ?? [])}. Do not repeat them. Include useful explanations and worked practical examples, not just headings or summaries.` }], instructions, moduleSchema);
   const output = await call.result.output;
   if (!output || output.lessons.length !== 5 || output.lessons.some(l => l.body.split(/\s+/).length < 250) || new Set(output.lessons.map(l => l.title)).size !== 5) throw new Error('Generated lessons did not meet the five-lesson content requirements.');
   validateQuestions(output.questions, 5);
   payload = output as Json;
  } else {
   const quizzes = existing?.flatMap(m => m.quizzes.flatMap(q => q.quiz_questions.map(v => v.prompt))) ?? [];
   const call = createResponsesCall(request, config, [{ role: 'user', content: `Write exactly 30 new final examination MCQs (mostly conceptual and scenario questions; at most 3 short, simple calculations) for "${program.title}" based ONLY on this taught material: ${JSON.stringify(existing?.map(m => ({ title: m.title, lessons: m.course_lessons })))}. Balance 10 questions per module. Mix concepts, application, scenarios, problem solving, professional judgment and reasoning. Make later questions moderately harder. Do not copy these module quiz questions: ${JSON.stringify(quizzes)}. Four plausible options and one correct index 0-3 per question.` }], instructions, finalSchema);
   const output = await call.result.output; if (!output) throw new Error('No examination was generated.');
   validateQuestions(output.questions, 30);
   if (output.questions.some(q => quizzes.some(p => p.toLowerCase().trim() === q.prompt.toLowerCase().trim()))) throw new Error('Final examination repeated a module question.');
   payload = output as Json;
  }
  const { error } = await db.rpc('store_curriculum_step', { job_id: job.id, expected_step: job.step, payload });
  if (error) throw new Error('Unable to save the prepared course content.');
  return { status: job.step === 6 ? 'completed' : 'queued', step: job.step + 1 };
 } catch (error) {
  const candidate = error as { statusCode?: number; message?: string };
  const status = candidate.statusCode === 402 || candidate.statusCode === 403 ? 'paused' : 'failed';
  const message = candidate.message ?? 'Course preparation failed.';
  await db.from('curriculum_jobs').update({ status, error_message: message.slice(0, 700), lease_until: null }).eq('id', job.id).eq('status', 'running');
  throw new Error(message);
 }
}