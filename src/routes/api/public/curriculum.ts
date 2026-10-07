import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/curriculum')({ server: { handlers: { POST: async ({ request }) => {
 const { authenticateCronRequest } = await import('@/integrations/supabase/cron-auth');
 const rejected = await authenticateCronRequest(request); if (rejected) return rejected;
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { processCurriculum } = await import('@/lib/curriculum.server');
 try { const result = await processCurriculum(supabaseAdmin, undefined, process.env['LOVABLE_API_KEY'] ?? ''); return Response.json(result); }
 catch (error) { return Response.json({ error: error instanceof Error ? error.message : 'Course preparation failed.' }, { status: 500 }); }
} } } });