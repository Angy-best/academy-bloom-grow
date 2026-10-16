CREATE OR REPLACE FUNCTION public.scaled_47_score(earned numeric, manual_raw numeric DEFAULT 0)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT round(least(47,greatest(0,coalesce(earned,0)))/47*88 + least(6,greatest(0,coalesce(manual_raw,0)))*2,2); $$;
REVOKE ALL ON FUNCTION public.scaled_47_score(numeric,numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.scaled_47_score(numeric,numeric) TO service_role;
CREATE OR REPLACE FUNCTION public.paper_layout_47(questions jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT jsonb_array_length(questions)=50 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(questions) WITH ORDINALITY x(v,i) WHERE (i<=47 AND coalesce(v->>'qtype','single')='open') OR (i>47 AND coalesce(v->>'qtype','single')<>'open'));
$$;
REVOKE ALL ON FUNCTION public.paper_layout_47(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.paper_layout_47(jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.score_47_snapshot(questions jsonb, answers integer[], texts text[], manual_raw numeric DEFAULT 0)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT public.scaled_47_score(coalesce(sum(CASE coalesce(v->>'qtype','single')
 WHEN 'text' THEN (public.normalize_answer(coalesce(texts[i],''))<>'' AND public.normalize_answer(coalesce(texts[i],'')) IN (SELECT public.normalize_answer(e) FROM jsonb_array_elements_text(coalesce(v->'accepted','[]'::jsonb)) e))::integer
 WHEN 'multiple' THEN CASE WHEN coalesce(answers[i],-1)>0 THEN (SELECT count(*) FROM generate_series(0,30) b WHERE b<jsonb_array_length(v->'options') AND ((answers[i]>>b)&1)=1 AND (((v->>'correct_mask')::integer>>b)&1)=1)::numeric/nullif((SELECT count(*) FROM generate_series(0,30) b WHERE b<jsonb_array_length(v->'options') AND (((v->>'correct_mask')::integer>>b)&1)=1),0) ELSE 0 END
 WHEN 'open' THEN 0 ELSE coalesce(((v->>'correct_index')::integer=answers[i])::integer,0) END),0),manual_raw)
 FROM jsonb_array_elements(questions) WITH ORDINALITY x(v,i) WHERE i<=47;
$$;
REVOKE ALL ON FUNCTION public.score_47_snapshot(jsonb,integer[],text[],numeric) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.score_47_snapshot(jsonb,integer[],text[],numeric) TO service_role;
ALTER TABLE public.quiz_attempts ADD COLUMN score_exact numeric;
COMMENT ON COLUMN public.quiz_attempts.score_exact IS 'Exact percentage for 47 auto / 3 manual papers; legacy integer score remains for compatibility.';
UPDATE public.quiz_attempts a SET score_exact=public.score_47_snapshot(s.questions,s.saved_answers,s.saved_texts,0) FROM public.assessment_sessions s WHERE s.attempt_id=a.id AND public.paper_layout_47(s.questions);
DO $migration$
DECLARE body text;
BEGIN
 SELECT pg_get_functiondef('public.finalize_academy_assessment(uuid,uuid,integer[],text[])'::regprocedure) INTO body;
 body:=replace(body,'open_n integer;','open_n integer; exact_pct numeric;');
 body:=replace(body,'did_pass:=pct>=CASE WHEN q.kind', 'IF public.paper_layout_47(s.questions) THEN exact_pct:=public.score_47_snapshot(s.questions,submitted,texts,0); pct:=floor(exact_pct); END IF;'||chr(10)||'did_pass:=pct>=CASE WHEN q.kind');
 body:=replace(body,'INSERT INTO quiz_attempts(quiz_id,user_id,score,passed,','INSERT INTO quiz_attempts(quiz_id,user_id,score,score_exact,passed,');
 body:=replace(body,'VALUES(q.id,target_user,pct,did_pass,','VALUES(q.id,target_user,pct,exact_pct,did_pass,');
 EXECUTE body;
END;
$migration$;
CREATE OR REPLACE FUNCTION public.sync_assessment_exact_score()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.score IS DISTINCT FROM OLD.score AND NEW.score_exact IS NOT DISTINCT FROM OLD.score_exact AND OLD.score_exact IS NOT NULL THEN NEW.score_exact:=NEW.score; END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_assessment_exact_score() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER sync_assessment_exact_score BEFORE UPDATE ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.sync_assessment_exact_score();
CREATE OR REPLACE FUNCTION public.academy_attempt_history()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'program_id',p.id,'title',p.title,'category',coalesce(a.assessment_category,CASE WHEN p.catalog_section='featured' THEN 'featured' WHEN p.fee_ngn=0 THEN 'free' ELSE 'paid' END),'score',CASE WHEN a.result_available_at<=now() THEN coalesce(a.score_exact,a.score) ELSE NULL END,'passed',CASE WHEN a.result_available_at<=now() THEN a.passed ELSE NULL END,'completed_at',a.completed_at,'available_at',a.result_available_at,'retry_at',CASE WHEN a.result_available_at<=now() THEN a.retry_at ELSE NULL END,'attempt_number',a.attempt_number) ORDER BY a.completed_at DESC),'[]'::jsonb) FROM quiz_attempts a JOIN quizzes q ON q.id=a.quiz_id AND q.kind='final' JOIN programs p ON p.id=q.program_id WHERE a.user_id=auth.uid();
$$;