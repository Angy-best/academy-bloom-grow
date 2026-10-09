ALTER TABLE public.assessment_sessions ADD COLUMN saved_answers integer[] NOT NULL DEFAULT '{}', ADD COLUMN remaining_seconds integer, ADD COLUMN clock_updated_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN paused boolean NOT NULL DEFAULT false, ADD COLUMN interruption_count integer NOT NULL DEFAULT 0, ADD COLUMN payment_id uuid;
ALTER TABLE public.quiz_attempts ADD COLUMN result_available_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN retry_at timestamptz, ADD COLUMN attempt_number integer NOT NULL DEFAULT 1, ADD COLUMN assessment_category text, ADD COLUMN payment_id uuid;
ALTER TABLE public.certificates ADD COLUMN available_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.programs ADD COLUMN payments_required boolean NOT NULL DEFAULT false;
CREATE SEQUENCE public.professional_certificate_serial;
REVOKE ALL ON SEQUENCE public.professional_certificate_serial FROM PUBLIC,anon,authenticated;
GRANT ALL ON SEQUENCE public.professional_certificate_serial TO service_role;
DROP POLICY own_attempts_read ON public.quiz_attempts;
CREATE POLICY own_attempts_read ON public.quiz_attempts FOR SELECT TO authenticated USING (user_id=auth.uid() AND result_available_at<=now());
DROP POLICY own_certificates_read ON public.certificates;
CREATE POLICY own_certificates_read ON public.certificates FOR SELECT TO authenticated USING (user_id=auth.uid() AND available_at<=now());
CREATE OR REPLACE FUNCTION public.start_academy_assessment(target_quiz uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE q public.quizzes; p public.programs; s public.assessment_sessions; last_attempt public.quiz_attempts; total integer; items jsonb; free boolean; ticket uuid;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO q FROM quizzes WHERE id=target_quiz;
SELECT * INTO p FROM programs WHERE id=q.program_id AND published AND deleted_at IS NULL;
IF p.id IS NULL THEN RAISE EXCEPTION 'Assessment unavailable.'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p.id::text,0));
free:=p.fee_ngn=0 AND p.catalog_section<>'featured';
SELECT * INTO s FROM assessment_sessions WHERE user_id=auth.uid() AND quiz_id=q.id AND attempt_id IS NULL ORDER BY started_at DESC LIMIT 1 FOR UPDATE;
IF s.id IS NULL THEN
IF q.kind='final' THEN
SELECT * INTO last_attempt FROM quiz_attempts WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id AND kind='final') ORDER BY completed_at DESC LIMIT 1;
IF last_attempt.id IS NOT NULL THEN
IF last_attempt.result_available_at>now() THEN RAISE EXCEPTION 'Your result will be available in My Certificates in 3 days after submission.'; END IF;
IF last_attempt.passed THEN RAISE EXCEPTION 'You have already passed this certification. View your certificate in My Certificates.'; END IF;
IF last_attempt.retry_at>now() THEN RAISE EXCEPTION 'You can try this certification again on %.',to_char(last_attempt.retry_at,'DD Mon YYYY'); END IF;
END IF;
END IF;
IF NOT free AND p.payments_required THEN
SELECT pay.id INTO ticket FROM payments pay WHERE pay.user_id=auth.uid() AND pay.program_id=p.id AND pay.status='paid' AND pay.amount_ngn>=p.fee_ngn AND NOT EXISTS(SELECT 1 FROM assessment_sessions ss WHERE ss.payment_id=pay.id) AND NOT EXISTS(SELECT 1 FROM quiz_attempts aa WHERE aa.payment_id=pay.id) ORDER BY pay.paid_at LIMIT 1;
IF ticket IS NULL THEN RAISE EXCEPTION 'A new payment is required before starting this assessment.'; END IF;
END IF;
IF NOT free THEN
IF q.kind<>'final' THEN RAISE EXCEPTION 'Assessment unavailable.'; END IF;
ELSIF q.kind='final' THEN
IF (SELECT count(*) FROM course_modules WHERE program_id=p.id)<>5 OR (SELECT count(*) FROM course_lessons l JOIN course_modules m ON m.id=l.module_id WHERE m.program_id=p.id)<>25 THEN RAISE EXCEPTION 'This free course is not ready for examination.'; END IF;
IF (SELECT count(*) FROM lesson_progress lp JOIN course_lessons l ON l.id=lp.lesson_id JOIN course_modules m ON m.id=l.module_id WHERE lp.user_id=auth.uid() AND m.program_id=p.id)<>25 OR (SELECT count(DISTINCT m.id) FROM course_modules m JOIN quizzes mq ON mq.module_id=m.id AND mq.kind='module' JOIN module_quiz_progress qp ON qp.quiz_id=mq.id AND qp.user_id=auth.uid() WHERE m.program_id=p.id)<>5 THEN RAISE EXCEPTION 'Complete the 25 lessons and all five module quizzes first.'; END IF;
ELSE
IF (SELECT count(*) FROM lesson_progress lp JOIN course_lessons l ON l.id=lp.lesson_id WHERE l.module_id=q.module_id AND lp.user_id=auth.uid())<>5 THEN RAISE EXCEPTION 'Complete this module''s five lessons first.'; END IF;
END IF;
SELECT count(*),jsonb_agg(jsonb_build_object('id',id,'prompt',prompt,'options',options,'correct_index',correct_index) ORDER BY sort_order,id) INTO total,items FROM quiz_questions WHERE quiz_id=q.id;
IF (free AND total<>(CASE WHEN q.kind='final' THEN 50 ELSE 5 END)) OR (NOT free AND (total<1 OR total>50)) OR EXISTS(SELECT 1 FROM quiz_questions WHERE quiz_id=q.id AND (cardinality(options)<>4 OR correct_index NOT BETWEEN 0 AND 3)) THEN RAISE EXCEPTION 'Assessment questions are not ready.'; END IF;
INSERT INTO enrollments(user_id,program_id) VALUES(auth.uid(),p.id) ON CONFLICT(user_id,program_id) DO NOTHING;
INSERT INTO assessment_sessions(user_id,quiz_id,questions,saved_answers,remaining_seconds,payment_id) VALUES(auth.uid(),q.id,items,array_fill(-1,ARRAY[total]),CASE WHEN q.time_limit_minutes IS NULL THEN NULL ELSE q.time_limit_minutes*60 END,ticket) RETURNING * INTO s;
ELSE
UPDATE assessment_sessions SET remaining_seconds=CASE WHEN remaining_seconds IS NULL THEN NULL ELSE greatest(0,remaining_seconds-CASE WHEN paused THEN 0 ELSE least(30,greatest(0,extract(epoch FROM now()-clock_updated_at)::integer)) END) END,clock_updated_at=now(),paused=false,interruption_count=interruption_count+CASE WHEN paused OR clock_updated_at<now()-interval '45 seconds' THEN 1 ELSE 0 END WHERE id=s.id RETURNING * INTO s;
END IF;
UPDATE enrollments SET status='In progress' WHERE user_id=auth.uid() AND program_id=p.id;
RETURN jsonb_build_object('session_id',s.id,'title',q.title,'kind',q.kind,'category',CASE WHEN p.catalog_section='featured' THEN 'featured' WHEN free THEN 'free' ELSE 'paid' END,'remaining_seconds',s.remaining_seconds,'deadline',NULL,'answers',s.saved_answers,'questions',(SELECT jsonb_agg(v-'correct_index' ORDER BY i) FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i)));
END; $$;
CREATE OR REPLACE FUNCTION public.save_academy_answers(target_session uuid, answer_values integer[], pause_session boolean DEFAULT false, report_interruption boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.assessment_sessions; elapsed integer;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO s FROM assessment_sessions WHERE id=target_session AND user_id=auth.uid() AND attempt_id IS NULL FOR UPDATE;
IF s.id IS NULL THEN RAISE EXCEPTION 'Assessment is no longer active.'; END IF;
IF cardinality(answer_values)<>jsonb_array_length(s.questions) OR EXISTS(SELECT 1 FROM unnest(answer_values) v WHERE v IS NULL OR v NOT BETWEEN -1 AND 3) THEN RAISE EXCEPTION 'Invalid answers.'; END IF;
elapsed:=CASE WHEN s.paused THEN 0 ELSE least(30,greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer)) END;
UPDATE assessment_sessions SET saved_answers=CASE WHEN remaining_seconds IS NOT NULL AND remaining_seconds<=elapsed THEN saved_answers ELSE answer_values END,remaining_seconds=CASE WHEN remaining_seconds IS NULL THEN NULL ELSE greatest(0,remaining_seconds-elapsed) END,clock_updated_at=now(),paused=pause_session,interruption_count=interruption_count+CASE WHEN report_interruption AND NOT paused THEN 1 ELSE 0 END WHERE id=s.id RETURNING * INTO s;
RETURN jsonb_build_object('remaining_seconds',s.remaining_seconds,'saved',true);
END; $$;
REVOKE ALL ON FUNCTION public.save_academy_answers(uuid,integer[],boolean,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_academy_answers(uuid,integer[],boolean,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.submit_academy_assessment(target_session uuid, answers integer[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.assessment_sessions; q public.quizzes; p public.programs; a public.quiz_attempts; c public.certificates; who public.profiles; n integer; correct integer; pct integer; did_pass boolean; free boolean; release_at timestamptz; retry_time timestamptz; category text; number integer; submitted integer[];
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO s FROM assessment_sessions WHERE id=target_session AND user_id=auth.uid() FOR UPDATE;
IF s.id IS NULL THEN RAISE EXCEPTION 'Assessment not found.'; END IF;
SELECT * INTO q FROM quizzes WHERE id=s.quiz_id;
SELECT * INTO p FROM programs WHERE id=q.program_id AND published AND deleted_at IS NULL;
IF p.id IS NULL THEN RAISE EXCEPTION 'Assessment unavailable.'; END IF;
free:=p.fee_ngn=0 AND p.catalog_section<>'featured';
category:=CASE WHEN p.catalog_section='featured' THEN 'featured' WHEN free THEN 'free' ELSE 'paid' END;
IF s.attempt_id IS NOT NULL THEN
SELECT * INTO a FROM quiz_attempts WHERE id=s.attempt_id;
SELECT * INTO c FROM certificates WHERE id=s.certificate_row_id AND available_at<=now();
RETURN jsonb_build_object('score',CASE WHEN a.result_available_at<=now() THEN a.score ELSE NULL END,'passed',CASE WHEN a.result_available_at<=now() THEN a.passed ELSE NULL END,'certificate',CASE WHEN c.id IS NULL THEN NULL ELSE to_jsonb(c) END,'available_at',a.result_available_at,'retry_at',CASE WHEN a.result_available_at<=now() THEN a.retry_at ELSE NULL END,'category',category);
END IF;
n:=jsonb_array_length(s.questions);
IF cardinality(answers)<>n OR EXISTS(SELECT 1 FROM unnest(answers) v WHERE v IS NULL OR v NOT BETWEEN -1 AND 3) THEN RAISE EXCEPTION 'Invalid answers.'; END IF;
submitted:=CASE WHEN s.remaining_seconds IS NOT NULL AND (s.remaining_seconds=0 OR (NOT s.paused AND s.remaining_seconds<=least(30,greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer)))) THEN s.saved_answers ELSE answers END;
IF cardinality(submitted)<>n THEN submitted:=array_fill(-1,ARRAY[n]); END IF;
SELECT count(*) INTO correct FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i) WHERE (x.v->>'correct_index')::integer=submitted[x.i];
pct:=floor(correct*100.0/n);
did_pass:=pct>=CASE WHEN q.kind='final' THEN 70 ELSE q.pass_mark END;
IF free AND q.kind='module' THEN
INSERT INTO module_quiz_progress(user_id,quiz_id,score) VALUES(auth.uid(),q.id,pct) ON CONFLICT(user_id,quiz_id) DO UPDATE SET completed_at=now(),score=EXCLUDED.score;
DELETE FROM assessment_sessions WHERE id=s.id;
RETURN jsonb_build_object('score',pct,'passed',did_pass,'certificate',NULL,'category',category);
END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p.id::text,0));
release_at:=CASE WHEN free THEN now() ELSE now()+interval '3 days' END;
retry_time:=CASE WHEN did_pass THEN NULL ELSE release_at+CASE WHEN category='featured' THEN interval '1 week' WHEN free THEN interval '2 weeks' ELSE interval '4 weeks' END END;
SELECT count(*)+1 INTO number FROM quiz_attempts WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id AND kind='final');
INSERT INTO quiz_attempts(quiz_id,user_id,score,passed,result_available_at,retry_at,attempt_number,assessment_category,payment_id) VALUES(q.id,auth.uid(),pct,did_pass,release_at,retry_time,number,category,s.payment_id) RETURNING * INTO a;
IF did_pass THEN
SELECT * INTO c FROM certificates WHERE user_id=auth.uid() AND program_id=p.id AND status='Valid' ORDER BY issued_at LIMIT 1;
IF c.id IS NULL THEN
SELECT * INTO who FROM profiles WHERE id=auth.uid();
INSERT INTO certificates(user_id,program_id,certificate_id,holder_name,certification,exam_score,available_at,issued_at) VALUES(auth.uid(),p.id,CASE WHEN free THEN public.new_free_certificate_id() ELSE 'SCA-PFA-'||to_char(release_at,'YYYY')||'-'||lpad(nextval('public.professional_certificate_serial')::text,5,'0') END,who.first_name||' '||who.last_name,p.title,pct,release_at,release_at::date) RETURNING * INTO c;
END IF;
END IF;
UPDATE enrollments SET status=CASE WHEN free THEN 'Completed' ELSE 'Awaiting result' END,progress=100 WHERE user_id=auth.uid() AND program_id=p.id;
UPDATE assessment_sessions SET saved_answers=submitted,attempt_id=a.id,certificate_row_id=c.id,paused=true WHERE id=s.id;
RETURN jsonb_build_object('score',CASE WHEN free THEN pct ELSE NULL END,'passed',CASE WHEN free THEN did_pass ELSE NULL END,'certificate',CASE WHEN free AND c.id IS NOT NULL THEN to_jsonb(c) ELSE NULL END,'available_at',release_at,'retry_at',CASE WHEN free THEN retry_time ELSE NULL END,'category',category);
END; $$;
CREATE OR REPLACE FUNCTION public.academy_attempt_history() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'program_id',p.id,'title',p.title,'category',coalesce(a.assessment_category,CASE WHEN p.catalog_section='featured' THEN 'featured' WHEN p.fee_ngn=0 THEN 'free' ELSE 'paid' END),'score',CASE WHEN a.result_available_at<=now() THEN a.score ELSE NULL END,'passed',CASE WHEN a.result_available_at<=now() THEN a.passed ELSE NULL END,'completed_at',a.completed_at,'available_at',a.result_available_at,'retry_at',CASE WHEN a.result_available_at<=now() THEN a.retry_at ELSE NULL END,'attempt_number',a.attempt_number) ORDER BY a.completed_at DESC),'[]'::jsonb) FROM quiz_attempts a JOIN quizzes q ON q.id=a.quiz_id AND q.kind='final' JOIN programs p ON p.id=q.program_id WHERE a.user_id=auth.uid(); $$;
REVOKE ALL ON FUNCTION public.academy_attempt_history() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.academy_attempt_history() TO authenticated;
CREATE OR REPLACE FUNCTION public.verify_academy_certificate(lookup_id text) RETURNS TABLE(certificate_id text,holder_name text,certification text,issued_at date,status text,image_url text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT c.certificate_id,c.holder_name,c.certification,c.issued_at,c.status,c.image_url FROM certificates c WHERE c.certificate_id=upper(trim(lookup_id)) AND c.status='Valid' AND c.available_at<=now() AND length(lookup_id) BETWEEN 8 AND 100 LIMIT 1 $$;
CREATE OR REPLACE FUNCTION public.verify_academy_certificate_details(lookup_id text) RETURNS TABLE(certificate_id text,holder_name text,certification text,issued_at date,status text,image_url text,exam_score integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT c.certificate_id,c.holder_name,c.certification,c.issued_at,c.status,c.image_url,c.exam_score FROM certificates c WHERE c.certificate_id=upper(trim(lookup_id)) AND c.status='Valid' AND c.available_at<=now() AND length(lookup_id) BETWEEN 8 AND 100 LIMIT 1 $$;