CREATE OR REPLACE FUNCTION public.start_academy_assessment(target_quiz uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE q public.quizzes; p public.programs; s public.assessment_sessions; total integer; items jsonb;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO q FROM quizzes WHERE id=target_quiz;
SELECT * INTO p FROM programs WHERE id=q.program_id AND published AND deleted_at IS NULL AND fee_ngn=0 AND catalog_section<>'featured';
IF p.id IS NULL THEN RAISE EXCEPTION 'Assessment unavailable.'; END IF;
IF q.kind='final' THEN
 IF (SELECT count(*) FROM course_modules WHERE program_id=p.id)<>5 OR (SELECT count(*) FROM course_lessons l JOIN course_modules m ON m.id=l.module_id WHERE m.program_id=p.id)<>25 THEN RAISE EXCEPTION 'This free course is not ready for examination.'; END IF;
 IF (SELECT count(*) FROM lesson_progress lp JOIN course_lessons l ON l.id=lp.lesson_id JOIN course_modules m ON m.id=l.module_id WHERE lp.user_id=auth.uid() AND m.program_id=p.id)<>25 OR (SELECT count(DISTINCT m.id) FROM course_modules m JOIN quizzes mq ON mq.module_id=m.id AND mq.kind='module' JOIN quiz_attempts a ON a.quiz_id=mq.id AND a.user_id=auth.uid() WHERE m.program_id=p.id)<>5 THEN RAISE EXCEPTION 'Complete the 25 lessons and all five module quizzes first.'; END IF;
ELSE
 IF (SELECT count(*) FROM lesson_progress lp JOIN course_lessons l ON l.id=lp.lesson_id WHERE l.module_id=q.module_id AND lp.user_id=auth.uid())<>5 THEN RAISE EXCEPTION 'Complete this module''s five lessons first.'; END IF;
END IF;
SELECT count(*),jsonb_agg(jsonb_build_object('id',id,'prompt',prompt,'options',options,'correct_index',correct_index) ORDER BY sort_order,id) INTO total,items FROM quiz_questions WHERE quiz_id=q.id;
IF total<>(CASE WHEN q.kind='final' THEN 50 ELSE 5 END) OR EXISTS(SELECT 1 FROM quiz_questions WHERE quiz_id=q.id AND (cardinality(options)<>4 OR correct_index NOT BETWEEN 0 AND 3)) THEN RAISE EXCEPTION 'Assessment questions are not ready.'; END IF;
INSERT INTO enrollments(user_id,program_id) VALUES(auth.uid(),p.id) ON CONFLICT(user_id,program_id) DO NOTHING;
SELECT * INTO s FROM assessment_sessions WHERE user_id=auth.uid() AND quiz_id=q.id AND attempt_id IS NULL AND (deadline IS NULL OR deadline>now()) ORDER BY started_at DESC LIMIT 1;
IF s.id IS NULL THEN INSERT INTO assessment_sessions(user_id,quiz_id,questions,deadline) VALUES(auth.uid(),q.id,items,CASE WHEN q.time_limit_minutes IS NULL THEN NULL ELSE now()+q.time_limit_minutes*interval '1 minute' END) RETURNING * INTO s; END IF;
RETURN jsonb_build_object('session_id',s.id,'title',q.title,'kind',q.kind,'deadline',s.deadline,'questions',(SELECT jsonb_agg(v-'correct_index') FROM jsonb_array_elements(s.questions) v));
END; $$;
REVOKE ALL ON FUNCTION public.start_academy_assessment(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_academy_assessment(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.submit_academy_assessment(target_session uuid, answers integer[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.assessment_sessions; q public.quizzes; p public.programs; a public.quiz_attempts; c public.certificates; who public.profiles; n integer; correct integer; pct integer; did_pass boolean;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO s FROM assessment_sessions WHERE id=target_session AND user_id=auth.uid() FOR UPDATE;
IF s.id IS NULL THEN RAISE EXCEPTION 'Assessment not found.'; END IF;
SELECT * INTO q FROM quizzes WHERE id=s.quiz_id;
SELECT * INTO p FROM programs WHERE id=q.program_id AND published AND deleted_at IS NULL AND fee_ngn=0 AND catalog_section<>'featured';
IF p.id IS NULL THEN RAISE EXCEPTION 'Assessment unavailable.'; END IF;
IF s.attempt_id IS NOT NULL THEN SELECT * INTO a FROM quiz_attempts WHERE id=s.attempt_id; SELECT * INTO c FROM certificates WHERE id=s.certificate_row_id; RETURN jsonb_build_object('score',a.score,'passed',a.passed,'certificate',CASE WHEN c.id IS NULL THEN NULL ELSE to_jsonb(c) END); END IF;
n=jsonb_array_length(s.questions);
IF cardinality(answers)<>n OR EXISTS(SELECT 1 FROM unnest(answers) v WHERE v IS NULL OR v NOT BETWEEN -1 AND 3) THEN RAISE EXCEPTION 'Invalid answers.'; END IF;
SELECT count(*) INTO correct FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i) WHERE (x.v->>'correct_index')::integer=answers[x.i];
pct=floor(correct*100.0/n);
IF s.deadline IS NOT NULL AND now()>s.deadline THEN pct=0; END IF;
did_pass=pct >= (CASE WHEN q.kind='final' THEN 70 ELSE q.pass_mark END);
INSERT INTO quiz_attempts(quiz_id,user_id,score,passed) VALUES(q.id,auth.uid(),pct,did_pass) RETURNING * INTO a;
IF q.kind='final' AND did_pass THEN
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p.id::text,0));
 SELECT * INTO c FROM certificates WHERE user_id=auth.uid() AND program_id=p.id AND status='Valid' ORDER BY issued_at LIMIT 1;
 IF c.id IS NULL THEN SELECT * INTO who FROM profiles WHERE id=auth.uid(); INSERT INTO certificates(user_id,program_id,certificate_id,holder_name,certification,exam_score) VALUES(auth.uid(),p.id,'SCA-FREE-'||to_char(current_date,'YYYY')||'-'||upper(replace(gen_random_uuid()::text,'-','')),who.first_name||' '||who.last_name,p.title,pct) RETURNING * INTO c; END IF;
 UPDATE enrollments SET status='Completed',progress=100 WHERE user_id=auth.uid() AND program_id=p.id;
END IF;
UPDATE assessment_sessions SET attempt_id=a.id,certificate_row_id=c.id WHERE id=s.id;
RETURN jsonb_build_object('score',pct,'passed',did_pass,'certificate',CASE WHEN c.id IS NULL THEN NULL ELSE to_jsonb(c) END);
END; $$;
REVOKE ALL ON FUNCTION public.submit_academy_assessment(uuid,integer[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.submit_academy_assessment(uuid,integer[]) TO authenticated;
CREATE OR REPLACE FUNCTION public.claim_curriculum_job(target_program uuid DEFAULT NULL) RETURNS SETOF public.curriculum_jobs LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE jid uuid; BEGIN IF EXISTS(SELECT 1 FROM curriculum_jobs WHERE status IN ('paused','denied')) THEN RETURN; END IF; SELECT j.id INTO jid FROM curriculum_jobs j JOIN programs p ON p.id=j.program_id WHERE j.status IN ('queued','running') AND (j.lease_until IS NULL OR j.lease_until<now()) AND p.deleted_at IS NULL AND p.fee_ngn=0 AND p.catalog_section<>'featured' AND (target_program IS NULL OR p.id=target_program) ORDER BY j.updated_at FOR UPDATE OF j SKIP LOCKED LIMIT 1; IF jid IS NOT NULL THEN RETURN QUERY UPDATE curriculum_jobs SET status='running',lease_until=now()+interval '10 minutes',updated_at=now() WHERE id=jid RETURNING *; END IF; END; $$;
REVOKE ALL ON FUNCTION public.claim_curriculum_job(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_curriculum_job(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.queue_free_course_curriculum() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NEW.fee_ngn=0 AND NEW.catalog_section<>'featured' AND NEW.deleted_at IS NULL THEN INSERT INTO curriculum_jobs(program_id) VALUES(NEW.id) ON CONFLICT(program_id) DO NOTHING; END IF; RETURN NEW; END; $$;
CREATE TRIGGER queue_free_curriculum AFTER INSERT OR UPDATE OF fee_ngn,catalog_section ON public.programs FOR EACH ROW EXECUTE FUNCTION public.queue_free_course_curriculum();