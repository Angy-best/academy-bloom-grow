ALTER TABLE public.quiz_questions ADD COLUMN qtype text NOT NULL DEFAULT 'single' CHECK (qtype IN ('single','multiple','truefalse','text','open')), ADD COLUMN correct_mask integer NOT NULL DEFAULT 0, ADD COLUMN accepted_answers text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.assessment_sessions ADD COLUMN saved_texts text[] NOT NULL DEFAULT '{}';
CREATE OR REPLACE FUNCTION public.normalize_answer(t text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT lower(btrim(regexp_replace(regexp_replace(coalesce(t,''),'[[:punct:]]','','g'),'\s+',' ','g'))) $$;
REVOKE ALL ON FUNCTION public.normalize_answer(text) FROM PUBLIC, anon, authenticated;
DROP FUNCTION public.save_academy_answers(uuid,integer[],boolean,boolean);
DROP FUNCTION public.submit_academy_assessment(uuid,integer[]);
CREATE OR REPLACE FUNCTION public.start_academy_assessment(target_quiz uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE q public.quizzes; p public.programs; s public.assessment_sessions; last_attempt public.quiz_attempts; total integer; items jsonb; free boolean; ticket uuid; taken integer;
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
IF free THEN
SELECT count(*) INTO taken FROM quiz_attempts WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id AND kind='final');
IF taken>=2 THEN RAISE EXCEPTION 'You have used the maximum of 2 attempts for this free course.'; END IF;
ELSIF last_attempt.passed AND NOT (p.catalog_section='featured' AND last_attempt.score<90) THEN
RAISE EXCEPTION 'You have already passed this certification. View your certificate in My Certificates.';
END IF;
IF NOT last_attempt.passed AND last_attempt.retry_at>now() THEN RAISE EXCEPTION 'You can try this certification again on %.',to_char(last_attempt.retry_at,'DD Mon YYYY'); END IF;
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
SELECT count(*),jsonb_agg(jsonb_build_object('id',id,'prompt',prompt,'options',options,'correct_index',correct_index,'qtype',qtype,'correct_mask',correct_mask,'accepted',to_jsonb(accepted_answers)) ORDER BY sort_order,id) INTO total,items FROM quiz_questions WHERE quiz_id=q.id;
IF (free AND total<>(CASE WHEN q.kind='final' THEN 30 ELSE 5 END)) OR (NOT free AND (total<1 OR total>50)) OR EXISTS(SELECT 1 FROM quiz_questions WHERE quiz_id=q.id AND qtype IN ('single','truefalse') AND ((free AND cardinality(options)<>4) OR (NOT free AND cardinality(options) NOT BETWEEN 2 AND 8) OR correct_index<0 OR correct_index>=cardinality(options))) OR EXISTS(SELECT 1 FROM quiz_questions WHERE quiz_id=q.id AND ((free AND qtype<>'single') OR (qtype='multiple' AND (cardinality(options) NOT BETWEEN 2 AND 8 OR correct_mask<1 OR correct_mask>=(1<<cardinality(options)))) OR (qtype='text' AND cardinality(accepted_answers)=0))) THEN RAISE EXCEPTION 'Assessment questions are not ready.'; END IF;
INSERT INTO enrollments(user_id,program_id) VALUES(auth.uid(),p.id) ON CONFLICT(user_id,program_id) DO NOTHING;
INSERT INTO assessment_sessions(user_id,quiz_id,questions,saved_texts,saved_answers,remaining_seconds,payment_id) VALUES(auth.uid(),q.id,items,array_fill(''::text,ARRAY[total]),array_fill(-1,ARRAY[total]),CASE WHEN q.time_limit_minutes IS NULL THEN NULL ELSE q.time_limit_minutes*60 END,ticket) RETURNING * INTO s;
ELSE
UPDATE assessment_sessions SET remaining_seconds=CASE WHEN remaining_seconds IS NULL THEN NULL ELSE greatest(0,remaining_seconds-CASE WHEN NOT (paused OR now()-clock_updated_at>interval '45 seconds') THEN least(30,greatest(0,extract(epoch FROM now()-clock_updated_at)::integer)) WHEN free THEN 0 ELSE greatest(0,extract(epoch FROM now()-clock_updated_at)::integer-1200) END) END,clock_updated_at=now(),paused=false,interruption_count=interruption_count+CASE WHEN paused OR clock_updated_at<now()-interval '45 seconds' THEN 1 ELSE 0 END WHERE id=s.id RETURNING * INTO s;
END IF;
UPDATE enrollments SET status='In progress' WHERE user_id=auth.uid() AND program_id=p.id;
RETURN jsonb_build_object('session_id',s.id,'title',q.title,'kind',q.kind,'category',CASE WHEN p.catalog_section='featured' THEN 'featured' WHEN free THEN 'free' ELSE 'paid' END,'remaining_seconds',s.remaining_seconds,'deadline',NULL,'answers',s.saved_answers,'texts',to_jsonb(s.saved_texts),'questions',(SELECT jsonb_agg(v-'correct_index'-'correct_mask'-'accepted' ORDER BY i) FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i)));
END; $function$;

CREATE OR REPLACE FUNCTION public.save_academy_answers(target_session uuid, answer_values integer[], pause_session boolean DEFAULT false, report_interruption boolean DEFAULT false, text_values text[] DEFAULT '{}'::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.assessment_sessions; elapsed integer;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO s FROM assessment_sessions WHERE id=target_session AND user_id=auth.uid() AND attempt_id IS NULL FOR UPDATE;
IF s.id IS NULL THEN RAISE EXCEPTION 'Assessment is no longer active.'; END IF;
IF cardinality(answer_values)<>jsonb_array_length(s.questions) OR EXISTS(SELECT 1 FROM unnest(answer_values) v WHERE v IS NULL OR v NOT BETWEEN -1 AND 255) OR (cardinality(text_values) NOT IN (0,jsonb_array_length(s.questions))) OR EXISTS(SELECT 1 FROM unnest(text_values) t WHERE t IS NULL OR length(t)>1000) THEN RAISE EXCEPTION 'Invalid answers.'; END IF;
elapsed:=CASE WHEN NOT (s.paused OR now()-s.clock_updated_at>interval '45 seconds') THEN least(30,greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer)) WHEN (SELECT pr.fee_ngn=0 AND pr.catalog_section<>'featured' FROM quizzes qz JOIN programs pr ON pr.id=qz.program_id WHERE qz.id=s.quiz_id) THEN 0 ELSE greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer-1200) END;
UPDATE assessment_sessions SET saved_answers=CASE WHEN remaining_seconds IS NOT NULL AND remaining_seconds<=elapsed THEN saved_answers ELSE answer_values END,saved_texts=CASE WHEN (remaining_seconds IS NOT NULL AND remaining_seconds<=elapsed) OR cardinality(text_values)=0 THEN saved_texts ELSE text_values END,remaining_seconds=CASE WHEN remaining_seconds IS NULL THEN NULL ELSE greatest(0,remaining_seconds-elapsed) END,clock_updated_at=now(),paused=pause_session,interruption_count=interruption_count+CASE WHEN report_interruption AND NOT paused THEN 1 ELSE 0 END WHERE id=s.id RETURNING * INTO s;
RETURN jsonb_build_object('remaining_seconds',s.remaining_seconds,'saved',true);
END; $function$;

CREATE OR REPLACE FUNCTION public.submit_academy_assessment(target_session uuid, answers integer[], answer_texts text[] DEFAULT '{}'::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.assessment_sessions; q public.quizzes; p public.programs; a public.quiz_attempts; c public.certificates; who public.profiles; n integer; correct integer; pct integer; did_pass boolean; free boolean; release_at timestamptz; retry_time timestamptz; category text; number integer; submitted integer[]; texts text[]; scored integer;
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
IF cardinality(answers)<>n OR EXISTS(SELECT 1 FROM unnest(answers) v WHERE v IS NULL OR v NOT BETWEEN -1 AND 255) OR cardinality(answer_texts) NOT IN (0,n) OR EXISTS(SELECT 1 FROM unnest(answer_texts) t WHERE t IS NULL OR length(t)>1000) THEN RAISE EXCEPTION 'Invalid answers.'; END IF;
submitted:=CASE WHEN s.remaining_seconds IS NOT NULL AND (s.remaining_seconds=0 OR (NOT s.paused AND s.remaining_seconds<=least(30,greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer)))) THEN s.saved_answers ELSE answers END;
IF cardinality(submitted)<>n THEN submitted:=array_fill(-1,ARRAY[n]); END IF;
texts:=CASE WHEN s.remaining_seconds IS NOT NULL AND (s.remaining_seconds=0 OR (NOT s.paused AND s.remaining_seconds<=least(30,greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer)))) THEN s.saved_texts WHEN cardinality(answer_texts)=0 THEN s.saved_texts ELSE answer_texts END;
IF cardinality(texts)<>n THEN texts:=array_fill(''::text,ARRAY[n]); END IF;
SELECT count(*) FILTER (WHERE CASE coalesce(x.v->>'qtype','single') WHEN 'open' THEN false WHEN 'text' THEN public.normalize_answer(texts[x.i])<>'' AND public.normalize_answer(texts[x.i]) IN (SELECT public.normalize_answer(e) FROM jsonb_array_elements_text(coalesce(x.v->'accepted','[]'::jsonb)) e) WHEN 'multiple' THEN submitted[x.i]>0 AND (x.v->>'correct_mask')::integer=submitted[x.i] ELSE (x.v->>'correct_index')::integer=submitted[x.i] END), count(*) FILTER (WHERE coalesce(x.v->>'qtype','single')<>'open') INTO correct,scored FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i);
pct:=CASE WHEN scored=0 THEN 0 ELSE floor(correct*100.0/scored) END;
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
UPDATE programs SET participant_count=participant_count+1, participant_label=CASE WHEN participant_count+1<1000 THEN (participant_count+1)::text WHEN participant_count+1<1000000 THEN rtrim(to_char((participant_count+1)/1000.0,'FM999990.0'),'.0')||'k' ELSE rtrim(to_char((participant_count+1)/1000000.0,'FM999990.0'),'.0')||'M' END WHERE id=p.id;
IF did_pass THEN
SELECT * INTO c FROM certificates WHERE user_id=auth.uid() AND program_id=p.id AND status='Valid' ORDER BY issued_at LIMIT 1;
IF c.id IS NULL THEN
SELECT * INTO who FROM profiles WHERE id=auth.uid();
INSERT INTO certificates(user_id,program_id,certificate_id,holder_name,certification,exam_score,available_at,issued_at) VALUES(auth.uid(),p.id,CASE WHEN free THEN public.new_free_certificate_id() ELSE public.professional_certificate_id_for_attempt(a.id) END,who.first_name||' '||who.last_name,p.title,pct,release_at,release_at::date) RETURNING * INTO c;
END IF;
END IF;
UPDATE enrollments SET status=CASE WHEN free THEN 'Completed' ELSE 'Awaiting result' END,progress=100 WHERE user_id=auth.uid() AND program_id=p.id;
UPDATE assessment_sessions SET saved_answers=submitted,saved_texts=texts,attempt_id=a.id,certificate_row_id=c.id,paused=true WHERE id=s.id;
RETURN jsonb_build_object('score',CASE WHEN free THEN pct ELSE NULL END,'passed',CASE WHEN free THEN did_pass ELSE NULL END,'certificate',CASE WHEN free AND c.id IS NOT NULL THEN to_jsonb(c) ELSE NULL END,'available_at',release_at,'retry_at',CASE WHEN free THEN retry_time ELSE NULL END,'category',category);
END;
$function$;

REVOKE ALL ON FUNCTION public.start_academy_assessment(uuid), public.save_academy_answers(uuid,integer[],boolean,boolean,text[]), public.submit_academy_assessment(uuid,integer[],text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_academy_assessment(uuid), public.save_academy_answers(uuid,integer[],boolean,boolean,text[]), public.submit_academy_assessment(uuid,integer[],text[]) TO authenticated;