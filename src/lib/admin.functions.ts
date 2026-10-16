import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { adminSession, requireAdmin, safeEqual } from './admin.server';

const uuid = z.string().uuid();
const fail = (msg: string, error: unknown) => { if (error) { console.error(msg, error); throw new Error(msg); } };

export const adminStatus = createServerFn({ method: 'GET' }).handler(async () => {
  const s = await adminSession();
  return { signedIn: !!s.data.ok };
});

export const adminLogin = createServerFn({ method: 'POST' })
  .inputValidator((i: unknown) => z.object({ username: z.string().max(200), password: z.string().max(200) }).parse(i))
  .handler(async ({ data }) => {
    const u = process.env['ADMIN_USERNAME'], p = process.env['ADMIN_PASSWORD'];
    if (!u || !p) throw new Error('Admin access is not configured.');
    // Lockout: 5 failed attempts within 15 minutes blocks sign-in for 15 minutes.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count } = await supabaseAdmin.from('admin_login_attempts').select('id', { count: 'exact', head: true }).gte('attempted_at', since);
    if ((count ?? 0) >= 5) return { ok: false as const, locked: true as const };
    const ok = (await safeEqual(data.username, u)) && (await safeEqual(data.password, p));
    if (!ok) { await supabaseAdmin.from('admin_login_attempts').insert({}); await new Promise(r => setTimeout(r, 800)); return { ok: false as const }; }
    await supabaseAdmin.from('admin_login_attempts').delete().lt('attempted_at', new Date().toISOString());
    const s = await adminSession();
    await s.update({ ok: true });
    return { ok: true as const };
  });

export const adminLogout = createServerFn({ method: 'POST' }).handler(async () => {
  const s = await adminSession();
  await s.clear();
  return { ok: true };
});

export const adminOverview = createServerFn({ method: 'GET' }).handler(async () => {
  const db = await requireAdmin();
  const [profiles, programs, enrollments, certs, attempts] = await Promise.all([
    db.from('profiles').select('id,first_name,last_name,email,phone,country,created_at').order('created_at', { ascending: false }),
    db.from('programs').select('id,title,fee_ngn,catalog_section').is('deleted_at', null),
    db.from('enrollments').select('user_id,program_id,status,enrolled_at'),
    db.from('certificates').select('id', { count: 'exact', head: true }),
    db.from('quiz_attempts').select('id,score,score_exact,passed,completed_at,result_available_at,attempt_number,user_id,quizzes!inner(title,kind,programs(id,title,catalog_section,fee_ngn))').eq('quizzes.kind', 'final').order('completed_at', { ascending: false }),
  ]);
  fail('Unable to load dashboard.', profiles.error || programs.error || enrollments.error || certs.error || attempts.error);
  const progById = new Map((programs.data ?? []).map(p => [p.id, p]));
  const people = new Map((profiles.data ?? []).map(p => [p.id, p]));
  const finals = (attempts.data ?? []).filter(a => a.quizzes?.kind === 'final').map(a=>({...a,score:a.score_exact??a.score}));
  const featuredIds = finals.filter(a => a.quizzes?.programs?.catalog_section === 'featured').map(a => a.id);
  const sessions = featuredIds.length ? await db.from('assessment_sessions').select('attempt_id,questions,saved_texts').in('attempt_id', featuredIds) : { data: [], error: null };
  fail('Unable to load bonus answers.', sessions.error);
  const openByAttempt = new Map((sessions.data ?? []).map(s => {
    const qs = Array.isArray(s.questions) ? s.questions as { qtype?: string; prompt?: string }[] : [];
    return [s.attempt_id as string, qs.flatMap((q, i) => q.qtype === 'open' ? [{ number: i + 1, answer: (s.saved_texts?.[i] ?? '').trim() }] : [])];
  }));
  const kindsByUser = new Map<string, Set<string>>();
  for (const e of enrollments.data ?? []) {
    const p = progById.get(e.program_id); if (!p) continue;
    const kind = p.catalog_section === 'featured' ? 'featured' : p.fee_ngn > 0 ? 'paid' : 'free';
    const set = kindsByUser.get(e.user_id) ?? new Set(); set.add(kind); kindsByUser.set(e.user_id, set);
  }
  const users = (profiles.data ?? []).map(p => ({ ...p, kinds: [...(kindsByUser.get(p.id) ?? [])] }));
  return {
    totalLearners: users.length,
    activeLearners: new Set((enrollments.data ?? []).filter(e => e.status !== 'Completed').map(e => e.user_id)).size,
    totalCourses: programs.data?.length ?? 0,
    certificatesIssued: certs.count ?? 0,
    examsCompleted: finals.length,
    passRate: finals.length ? Math.round((finals.filter(a => a.passed).length / finals.length) * 100) : 0,
    users,
    certificationResults: (programs.data ?? []).filter(p => p.catalog_section === 'featured').map(p => ({ id: p.id, title: p.title, featured: p.catalog_section === 'featured', results: finals.filter(a => a.quizzes?.programs?.id === p.id).map(a => { const who = people.get(a.user_id); return { id: a.id, learner: who ? `${who.first_name} ${who.last_name}` : 'Learner', country: who?.country ?? null, phone: who?.phone ?? null, score: a.score, passed: a.passed, attempt: a.attempt_number, bonus: openByAttempt.get(a.id) ?? [], shown: Date.parse(a.result_available_at) <= Date.now(), available_at: a.result_available_at }; }) })),
    recentRegistrations: users,
    recentResults: finals.map(a => {
      const who = people.get(a.user_id);
      return { id: a.id, learner: who ? `${who.first_name} ${who.last_name}` : 'Learner', quiz: a.quizzes?.title ?? 'Quiz', course: a.quizzes?.programs?.title ?? '', kind: a.quizzes?.kind ?? '', score: a.score, passed: a.passed, completed_at: a.completed_at };
    }),
  };
});

export const adminPrograms = createServerFn({ method: 'GET' }).handler(async () => {
  const db = await requireAdmin();
  const { data, error } = await db.from('programs').select('*').is('deleted_at', null).order('sort_order');
  fail('Unable to load courses.', error);
  return data ?? [];
});

const programInput = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().min(2).max(2000),
  certification_type: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(120),
  duration: z.string().trim().max(120),
  fee_ngn: z.number().int().min(0).max(100_000_000),
  catalog_section: z.enum(['featured', 'certification', 'program']),
  modules: z.number().int().min(0).max(500).nullable(),
  lessons: z.number().int().min(0).max(5000).nullable(),
  published: z.boolean(),
});
export const saveProgram = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => programInput.parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { id, ...row } = data;
  const { isFreeCourse } = await import('./free-course-rules');
  const free = isFreeCourse(row.fee_ngn, row.catalog_section);
  const values = { ...row, ...(free ? { modules: 5, lessons: 25, pass_score: 70 } : {}) };
  const res = id ? await db.from('programs').update(values).eq('id', id).is('deleted_at', null).select('id').single() : await db.from('programs').insert({ ...values, sort_order: 100 }).select('id').single();
  fail('Unable to save course.', res.error);
  if (free && res.data) { const { queueCurriculum } = await import('./curriculum.server'); await queueCurriculum(db, res.data.id); }
  return { ok: true };
});

export const setPublished = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ id: uuid, published: z.boolean() }).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { error } = await db.from('programs').update({ published: data.published }).eq('id', data.id).is('deleted_at', null);
  fail('Unable to update course.', error);
  return { ok: true };
});

export const courseContent = createServerFn({ method: 'GET' }).inputValidator((i: unknown) => z.object({ programId: uuid }).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const [mods, quizzes] = await Promise.all([
    db.from('course_modules').select('*, course_lessons(*)').eq('program_id', data.programId).order('sort_order'),
    db.from('quizzes').select('*, quiz_questions(*)').eq('program_id', data.programId).order('created_at'),
  ]);
  fail('Unable to load course content.', mods.error || quizzes.error);
  const quizIds = (quizzes.data ?? []).filter(q => q.kind === 'final').map(q => q.id);
  const attempts = quizIds.length ? await db.from('quiz_attempts').select('id,quiz_id,score,score_exact,passed,completed_at,profiles(first_name,last_name,email)').in('quiz_id', quizIds).order('completed_at', { ascending: false }) : { data: [], error: null };
  fail('Unable to load scores.', attempts.error);
  return {
    modules: (mods.data ?? []).map(m => ({ ...m, course_lessons: [...m.course_lessons].sort((a, b) => a.sort_order - b.sort_order) })),
    quizzes: (quizzes.data ?? []).map(q => ({ ...q, quiz_questions: [...q.quiz_questions].sort((a, b) => a.sort_order - b.sort_order), attempts: (attempts.data ?? []).filter(a => a.quiz_id === q.id).map(a=>({...a,score:a.score_exact??a.score})) })),
  };
});

export const saveModule = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ id: uuid.optional(), program_id: uuid, title: z.string().trim().min(1).max(200), sort_order: z.number().int() }).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { id, ...row } = data;
  const res = id ? await db.from('course_modules').update({ title: row.title }).eq('id', id) : await db.from('course_modules').insert(row);
  fail('Unable to save module.', res.error);
  return { ok: true };
});

const tables = ['course_modules', 'course_lessons', 'quizzes', 'quiz_questions'] as const;
export const deleteItem = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ table: z.enum(tables), id: uuid }).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { error } = await db.from(data.table).delete().eq('id', data.id);
  fail('Unable to delete.', error);
  return { ok: true };
});

export const reorder = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ table: z.enum(['course_modules', 'course_lessons']), ids: z.array(uuid).max(500) }).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const results = await Promise.all(data.ids.map((id, index) => db.from(data.table).update({ sort_order: index }).eq('id', id)));
  fail('Unable to reorder.', results.find(r => r.error)?.error);
  return { ok: true };
});

export const saveLesson = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({
  id: uuid.optional(), module_id: uuid, title: z.string().trim().min(1).max(200),
  content_type: z.enum(['text', 'video', 'pdf', 'presentation', 'file']), body: z.string().max(20000).nullable(),
  file_path: z.string().max(500).nullable(), file_name: z.string().max(300).nullable(), sort_order: z.number().int(),
}).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { id, ...row } = data;
  const res = id ? await db.from('course_lessons').update(row).eq('id', id) : await db.from('course_lessons').insert(row);
  fail('Unable to save lesson.', res.error);
  return { ok: true };
});

export const createUploadUrl = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ fileName: z.string().min(1).max(300) }).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const safe = data.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);
  const path = `${crypto.randomUUID()}/${safe}`;
  const { data: signed, error } = await db.storage.from('course-materials').createSignedUploadUrl(path);
  fail('Unable to prepare upload.', error);
  if (!signed) throw new Error('Unable to prepare upload.');
  return { path, token: signed.token };
});

export const fileLink = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ path: z.string().max(500) }).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { data: signed, error } = await db.storage.from('course-materials').createSignedUrl(data.path, 600);
  fail('Unable to open file.', error);
  if (!signed) throw new Error('Unable to open file.');
  return { url: signed.signedUrl };
});

export const saveQuiz = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({
  id: uuid.optional(), program_id: uuid, module_id: uuid.nullable(), kind: z.enum(['module', 'final']),
  title: z.string().trim().min(1).max(200), pass_mark: z.number().int().min(0).max(100), time_limit_minutes: z.number().int().min(1).max(1440).nullable(),
}).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { id, ...row } = data;
  const res = id ? await db.from('quizzes').update(row).eq('id', id) : await db.from('quizzes').insert(row);
  fail('Unable to save quiz.', res.error);
  return { ok: true };
});

export const saveQuestion = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({
  id: uuid.optional(), quiz_id: uuid, prompt: z.string().trim().min(1).max(2000),
  qtype: z.enum(['single', 'multiple', 'truefalse', 'text', 'open']).default('single'),
  options: z.array(z.string().trim().min(1).max(500)).max(8), correct_index: z.number().int().min(0), correct_mask: z.number().int().min(0).max(255).default(0),
  accepted_answers: z.array(z.string().trim().min(1).max(200)).max(20).default([]), sort_order: z.number().int(),
}).refine(q => q.qtype === 'text' || q.qtype === 'open' ? q.options.length === 0 : q.options.length >= 2, 'Check the options')
  .refine(q => q.qtype !== 'single' && q.qtype !== 'truefalse' || q.correct_index < q.options.length, 'Choose the correct answer')
  .refine(q => q.qtype !== 'multiple' || (q.correct_mask > 0 && q.correct_mask < (1 << q.options.length)), 'Choose the correct answers')
  .refine(q => q.qtype !== 'text' || q.accepted_answers.length > 0, 'Add at least one accepted answer').parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { id, ...row } = data;
  const res = id ? await db.from('quiz_questions').update(row).eq('id', id) : await db.from('quiz_questions').insert(row);
  fail('Unable to save question.', res.error);
  return { ok: true };
});

export const adminRevenue = createServerFn({ method: 'POST' })
  .inputValidator((i: unknown) => z.object({ from: z.string().datetime(), to: z.string().datetime() }).parse(i))
  .handler(async ({ data }) => {
    const db = await requireAdmin();
    const [programs, payments] = await Promise.all([
      db.from('programs').select('id,title,fee_ngn').is('deleted_at', null).gt('fee_ngn', 0).order('sort_order'),
      db.from('payments').select('program_id,amount_ngn').eq('mode', 'live').eq('status', 'paid').eq('provider', 'flutterwave').gte('paid_at', data.from).lt('paid_at', data.to),
    ]);
    fail('Unable to load revenue.', programs.error || payments.error);
    const byProgram = new Map<string, { total: number; count: number }>();
    for (const p of payments.data ?? []) { const c = byProgram.get(p.program_id) ?? { total: 0, count: 0 }; c.total += p.amount_ngn; c.count++; byProgram.set(p.program_id, c); }
    return {
      total: (payments.data ?? []).reduce((s, p) => s + p.amount_ngn, 0),
      courses: (programs.data ?? []).map(p => ({ id: p.id, title: p.title, fee_ngn: p.fee_ngn, total: byProgram.get(p.id)?.total ?? 0, sales: byProgram.get(p.id)?.count ?? 0 })),
    };
  });

export const deleteCourse = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ id: uuid }).parse(i)).handler(async ({ data }) => {
 const db = await requireAdmin();
 const { error } = await db.rpc('delete_unpublished_academy_course', { course_id: data.id });
 if (error) throw new Error('Only an unpublished course can be deleted.');
 return { ok: true };
});
export const curriculumStatus = createServerFn({ method: 'GET' }).handler(async () => {
 const db = await requireAdmin(); const { data, error } = await db.from('curriculum_jobs').select('program_id,status,step,error_message');
 fail('Unable to load course preparation.', error); return data ?? [];
});
export const prepareCurriculum = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ id: uuid, resume: z.boolean() }).parse(i)).handler(async ({ data }) => {
 const db = await requireAdmin(); const { queueCurriculum, processCurriculum } = await import('./curriculum.server');
 await queueCurriculum(db, data.id);
 if (data.resume) await db.from('curriculum_jobs').update({ status: 'queued', error_message: null }).eq('program_id', data.id).in('status', ['failed','paused']);
 const apiKey = process.env['LOVABLE_API_KEY'] ?? '';
 return processCurriculum(db, data.id, apiKey);
});

export const setAttemptScore = createServerFn({ method: 'POST' }).inputValidator((i: unknown) => z.object({ id: uuid, score: z.number().int().min(0).max(100) }).parse(i)).handler(async ({ data }) => {
  const db = await requireAdmin();
  const { error } = await db.rpc('admin_set_attempt_score', { target_attempt: data.id, new_score: data.score });
  if (error) throw new Error(error.message);
  return { ok: true };
});
