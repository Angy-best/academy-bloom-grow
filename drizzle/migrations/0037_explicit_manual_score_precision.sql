DO $migration$
DECLARE body text;
BEGIN
SELECT pg_get_functiondef('public.admin_set_attempt_score(uuid,integer)'::regprocedure) INTO body;
body:=replace(body,'SET score=new_score,passed=ok,','SET score=new_score,score_exact=CASE WHEN a.score_exact IS NOT NULL THEN new_score ELSE NULL END,passed=ok,');
EXECUTE body;
END;
$migration$;
CREATE OR REPLACE FUNCTION public.sync_assessment_exact_score()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
RETURN NEW;
END;
$$;