import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { isCourseLocked } from './catalog-rules';

/** Signed-in learners can open any published course; paid ones lock once payments go live. */
export const getCourseLessons = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ programId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: program, error } = await context.supabase.from('programs').select('id,title,description,fee_ngn,certification_type').eq('id', data.programId).eq('published', true).maybeSingle();
    if (error) throw new Error('Unable to load this course.');
    if (!program) return null;
    const { data: paid } = await context.supabase.from('payments').select('id').eq('program_id', program.id).eq('user_id', context.userId).eq('status', 'paid').limit(1);
    if (isCourseLocked(program.fee_ngn, (paid?.length ?? 0) > 0)) return { program, locked: true as const, modules: [] };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: mods, error: modErr } = await supabaseAdmin.from('course_modules').select('id,title,sort_order,course_lessons(id,title,content_type,body,file_path,file_name,sort_order)').eq('program_id', program.id).order('sort_order');
    if (modErr) throw new Error('Unable to load lessons.');
    const modules = await Promise.all((mods ?? []).map(async m => ({
      id: m.id, title: m.title,
      lessons: await Promise.all([...m.course_lessons].sort((a, b) => a.sort_order - b.sort_order).map(async l => {
        let url: string | null = null;
        if (l.file_path) { const { data: s } = await supabaseAdmin.storage.from('course-materials').createSignedUrl(l.file_path, 3600); url = s?.signedUrl ?? null; }
        return { id: l.id, title: l.title, content_type: l.content_type, body: l.body, file_name: l.file_name, url };
      })),
    })));
    return { program, locked: false as const, modules };
  });
