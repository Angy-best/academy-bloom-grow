CREATE OR REPLACE FUNCTION public.submit_academy_assessment(target_session uuid, answers integer[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
IF cardinality(answers)<>n OR EXISTS(SELECT 1 FROM unnest(answers) v WHERE v IS NULL OR v NOT BETWEEN -1 AND 7) THEN RAISE EXCEPTION 'Invalid answers.'; END IF;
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
UPDATE programs SET participant_count=participant_count+1, participant_label=CASE WHEN participant_count+1<1000 THEN (participant_count+1)::text WHEN participant_count+1<1000000 THEN rtrim(to_char((participant_count+1)/1000.0,'FM999990.0'),'.0')||'k' ELSE rtrim(to_char((participant_count+1)/1000000.0,'FM999990.0'),'.0')||'M' END WHERE id=p.id;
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
END;
$$;