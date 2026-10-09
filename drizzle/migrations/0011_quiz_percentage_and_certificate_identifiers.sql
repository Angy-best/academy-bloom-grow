ALTER TABLE public.module_quiz_progress ADD COLUMN score integer;
ALTER TABLE public.module_quiz_progress ADD CONSTRAINT module_quiz_score_range CHECK (score BETWEEN 0 AND 100);
COMMENT ON COLUMN public.module_quiz_progress.score IS 'Learner-only quiz percentage shown only on its quiz page; not an examination record. Historical completion-only rows have unknown scores.';
ALTER TABLE public.programs ADD COLUMN distinction_deadline date;
CREATE OR REPLACE FUNCTION public.new_free_certificate_id() RETURNS text LANGUAGE plpgsql SET search_path=public AS $$
DECLARE candidate text;
BEGIN
 LOOP
  candidate := (('x'||substr(replace(gen_random_uuid()::text,'-',''),1,23))::bit(92)::numeric % 9000000000000000000000000000::numeric + 1000000000000000000000000000::numeric)::text;
  EXIT WHEN NOT EXISTS(SELECT 1 FROM public.certificates WHERE certificate_id=candidate);
 END LOOP;
 RETURN candidate;
END;
$$;
REVOKE ALL ON FUNCTION public.new_free_certificate_id() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.new_free_certificate_id() TO service_role;
CREATE OR REPLACE FUNCTION public.submit_academy_assessment(target_session uuid, answers integer[])
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s public.assessment_sessions; q public.quizzes; p public.programs; a public.quiz_attempts; c public.certificates; who public.profiles; n integer; correct integer; answered integer; pct integer; did_pass boolean; free boolean;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO s FROM assessment_sessions WHERE id=target_session AND user_id=auth.uid() FOR UPDATE;
IF s.id IS NULL THEN RAISE EXCEPTION 'Assessment not found.'; END IF;
SELECT * INTO q FROM quizzes WHERE id=s.quiz_id;
SELECT * INTO p FROM programs WHERE id=q.program_id AND published AND deleted_at IS NULL;
IF p.id IS NULL THEN RAISE EXCEPTION 'Assessment unavailable.'; END IF;
free := p.fee_ngn=0 AND p.catalog_section<>'featured';
IF s.attempt_id IS NOT NULL THEN SELECT * INTO a FROM quiz_attempts WHERE id=s.attempt_id; SELECT * INTO c FROM certificates WHERE id=s.certificate_row_id; RETURN jsonb_build_object('score',a.score,'passed',a.passed,'certificate',CASE WHEN c.id IS NULL THEN NULL ELSE to_jsonb(c) END); END IF;
n=jsonb_array_length(s.questions);
IF cardinality(answers)<>n OR EXISTS(SELECT 1 FROM unnest(answers) v WHERE v IS NULL OR v NOT BETWEEN -1 AND 3) THEN RAISE EXCEPTION 'Invalid answers.'; END IF;
SELECT count(*) INTO correct FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i) WHERE (x.v->>'correct_index')::integer=answers[x.i];
SELECT count(*) INTO answered FROM unnest(answers) v WHERE v>=0;
IF free THEN pct=floor(correct*100.0/n); ELSE pct=CASE WHEN answered=0 THEN 0 ELSE floor(correct*100.0/answered) END; END IF;
IF s.deadline IS NOT NULL AND now()>s.deadline + interval '1 minute' THEN pct=0; END IF;
did_pass=pct >= (CASE WHEN free AND q.kind='final' THEN 70 ELSE q.pass_mark END);
IF free AND q.kind='module' THEN
 INSERT INTO module_quiz_progress(user_id,quiz_id,score) VALUES(auth.uid(),q.id,pct) ON CONFLICT(user_id,quiz_id) DO UPDATE SET completed_at=now(),score=EXCLUDED.score;
 DELETE FROM assessment_sessions WHERE id=s.id;
 RETURN jsonb_build_object('score',pct,'passed',did_pass,'certificate',NULL);
END IF;
INSERT INTO quiz_attempts(quiz_id,user_id,score,passed) VALUES(q.id,auth.uid(),pct,did_pass) RETURNING * INTO a;
IF free AND q.kind='final' AND did_pass THEN
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p.id::text,0));
 SELECT * INTO c FROM certificates WHERE user_id=auth.uid() AND program_id=p.id AND status='Valid' ORDER BY issued_at LIMIT 1;
 IF c.id IS NULL THEN SELECT * INTO who FROM profiles WHERE id=auth.uid(); INSERT INTO certificates(user_id,program_id,certificate_id,holder_name,certification,exam_score) VALUES(auth.uid(),p.id,public.new_free_certificate_id(),who.first_name||' '||who.last_name,p.title,pct) RETURNING * INTO c; END IF;
 UPDATE enrollments SET status='Completed',progress=100 WHERE user_id=auth.uid() AND program_id=p.id;
ELSIF NOT free THEN
 UPDATE enrollments SET status='Completed',progress=100 WHERE user_id=auth.uid() AND program_id=p.id;
END IF;
UPDATE assessment_sessions SET attempt_id=a.id,certificate_row_id=c.id WHERE id=s.id;
RETURN jsonb_build_object('score',pct,'passed',did_pass,'certificate',CASE WHEN c.id IS NULL THEN NULL ELSE to_jsonb(c) END);
END; $function$;
REVOKE ALL ON FUNCTION public.submit_academy_assessment(uuid, integer[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_academy_assessment(uuid, integer[]) TO authenticated;