CREATE OR REPLACE FUNCTION public.academy_catalog_exam_details()
RETURNS TABLE(program_id uuid, time_limit_minutes integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT p.id, q.time_limit_minutes
 FROM public.programs p
 JOIN LATERAL (SELECT x.time_limit_minutes FROM public.quizzes x WHERE x.program_id=p.id AND x.kind='final' ORDER BY x.created_at DESC, x.id DESC LIMIT 1) q ON true
 WHERE p.published AND p.deleted_at IS NULL AND (p.fee_ngn>0 OR p.catalog_section='featured');
$$;
REVOKE ALL ON FUNCTION public.academy_catalog_exam_details() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.academy_catalog_exam_details() TO anon, authenticated, service_role;
COMMENT ON FUNCTION public.academy_catalog_exam_details() IS 'Public catalog metadata only: published exam time limits, never questions, answers, attempts or learner details.';