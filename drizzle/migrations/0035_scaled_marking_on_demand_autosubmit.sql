CREATE OR REPLACE FUNCTION public.finalize_academy_assessment(target_session uuid, target_user uuid, answers integer[], answer_texts text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.assessment_sessions; q public.quizzes; p public.programs; a public.quiz_attempts; c public.certificates; who public.profiles; n integer; correct numeric; pct integer; did_pass boolean; free boolean; release_at timestamptz; retry_time timestamptz; category text; number integer; submitted integer[]; texts text[]; scored integer; auto_max numeric; open_n integer;
BEGIN
SELECT * INTO s FROM assessment_sessions WHERE id=target_session FOR UPDATE;
IF s.id IS NULL OR s.attempt_id IS NOT NULL THEN RETURN NULL; END IF;
SELECT * INTO q FROM quizzes WHERE id=s.quiz_id;
SELECT * INTO p FROM programs WHERE id=q.program_id AND published AND deleted_at IS NULL;
IF p.id IS NULL THEN RETURN NULL; END IF;
free:=p.fee_ngn=0 AND p.catalog_section<>'featured';
category:=CASE WHEN p.catalog_section='featured' THEN 'featured' WHEN free THEN 'free' ELSE 'paid' END;
n:=jsonb_array_length(s.questions);
submitted:=answers;
IF submitted IS NULL OR cardinality(submitted)<>n THEN submitted:=s.saved_answers; END IF;
IF submitted IS NULL OR cardinality(submitted)<>n THEN submitted:=array_fill(-1,ARRAY[n]); END IF;
texts:=answer_texts;
IF texts IS NULL OR cardinality(texts)<>n THEN texts:=s.saved_texts; END IF;
IF texts IS NULL OR cardinality(texts)<>n THEN texts:=array_fill(''::text,ARRAY[n]); END IF;
-- Normal questions 2 marks; multi-select 1 mark split across correct options. Open responses are admin-marked bonus worth 2 marks each on a 1-mark-per-question scale (4% each when 50 questions), so auto-marked questions are scaled to the remaining share (e.g. 47 auto -> 88%).
SELECT coalesce(sum(CASE coalesce(x.v->>'qtype','single') WHEN 'open' THEN 0 WHEN 'text' THEN 2*(public.normalize_answer(texts[x.i])<>'' AND public.normalize_answer(texts[x.i]) IN (SELECT public.normalize_answer(e) FROM jsonb_array_elements_text(coalesce(x.v->'accepted','[]'::jsonb)) e))::integer WHEN 'multiple' THEN CASE WHEN submitted[x.i]>0 THEN (SELECT count(*) FROM generate_series(0,30) b WHERE b.b<jsonb_array_length(x.v->'options') AND ((submitted[x.i]>>b.b)&1)=1 AND (((x.v->>'correct_mask')::integer>>b.b)&1)=1)::numeric/nullif((SELECT count(*) FROM generate_series(0,30) b WHERE b.b<jsonb_array_length(x.v->'options') AND (((x.v->>'correct_mask')::integer>>b.b)&1)=1),0) ELSE 0 END ELSE 2*((x.v->>'correct_index')::integer=submitted[x.i])::integer END),0),
 coalesce(sum(CASE coalesce(x.v->>'qtype','single') WHEN 'open' THEN 0 WHEN 'multiple' THEN 1 ELSE 2 END),0),
 count(*) FILTER (WHERE coalesce(x.v->>'qtype','single')='open')
 INTO correct,auto_max,open_n FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i);
pct:=CASE WHEN n=0 OR auto_max=0 THEN 0 ELSE floor(correct/auto_max*greatest(0,100-open_n*200.0/n)+0.0000001) END;
did_pass:=pct>=CASE WHEN q.kind='final' THEN 70 ELSE q.pass_mark END;
IF free AND q.kind='module' THEN
INSERT INTO module_quiz_progress(user_id,quiz_id,score) VALUES(target_user,q.id,pct) ON CONFLICT(user_id,quiz_id) DO UPDATE SET completed_at=now(),score=EXCLUDED.score;
DELETE FROM assessment_sessions WHERE id=s.id;
RETURN jsonb_build_object('score',pct,'passed',did_pass,'certificate',NULL,'category',category);
END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(target_user::text||p.id::text,0));
release_at:=CASE WHEN free THEN now() ELSE now()+interval '3 days' END;
retry_time:=CASE WHEN did_pass THEN NULL ELSE release_at+CASE WHEN category='featured' THEN interval '1 week' WHEN free THEN interval '2 weeks' ELSE interval '4 weeks' END END;
SELECT count(*)+1 INTO number FROM quiz_attempts WHERE user_id=target_user AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id AND kind='final');
INSERT INTO quiz_attempts(quiz_id,user_id,score,passed,result_available_at,retry_at,attempt_number,assessment_category,payment_id) VALUES(q.id,target_user,pct,did_pass,release_at,retry_time,number,category,s.payment_id) RETURNING * INTO a;
UPDATE programs SET participant_count=participant_count+1, participant_label=CASE WHEN participant_count+1<1000 THEN (participant_count+1)::text WHEN participant_count+1<1000000 THEN rtrim(to_char((participant_count+1)/1000.0,'FM999990.0'),'.0')||'k' ELSE rtrim(to_char((participant_count+1)/1000000.0,'FM999990.0'),'.0')||'M' END WHERE id=p.id;
IF did_pass THEN
SELECT * INTO c FROM certificates WHERE user_id=target_user AND program_id=p.id AND status='Valid' ORDER BY issued_at LIMIT 1;
IF c.id IS NULL THEN
SELECT * INTO who FROM profiles WHERE id=target_user;
INSERT INTO certificates(user_id,program_id,certificate_id,holder_name,certification,exam_score,available_at,issued_at) VALUES(target_user,p.id,CASE WHEN free THEN public.new_free_certificate_id() ELSE public.professional_certificate_id_for_attempt(a.id) END,who.first_name||' '||who.last_name,p.title,pct,release_at,release_at::date) RETURNING * INTO c;
END IF;
END IF;
UPDATE enrollments SET status=CASE WHEN free THEN 'Completed' ELSE 'Awaiting result' END,progress=100 WHERE user_id=target_user AND program_id=p.id;
UPDATE assessment_sessions SET saved_answers=submitted,saved_texts=texts,attempt_id=a.id,certificate_row_id=c.id,paused=true WHERE id=s.id;
RETURN jsonb_build_object('score',CASE WHEN free THEN pct ELSE NULL END,'passed',CASE WHEN free THEN did_pass ELSE NULL END,'certificate',CASE WHEN free AND c.id IS NOT NULL THEN to_jsonb(c) ELSE NULL END,'available_at',release_at,'retry_at',CASE WHEN free THEN retry_time ELSE NULL END,'category',category);
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_expired_assessments_for(target_user uuid)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s public.assessment_sessions; elapsed integer; free boolean; done integer:=0;
BEGIN
FOR s IN SELECT * FROM assessment_sessions WHERE user_id=target_user AND attempt_id IS NULL AND remaining_seconds IS NOT NULL LOOP
SELECT pr.fee_ngn=0 AND pr.catalog_section<>'featured' INTO free FROM quizzes qz JOIN programs pr ON pr.id=qz.program_id WHERE qz.id=s.quiz_id;
IF free THEN CONTINUE; END IF;
elapsed:=CASE WHEN NOT (s.paused OR now()-s.clock_updated_at>interval '45 seconds') THEN least(30,greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer)) ELSE greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer-1200) END;
IF s.remaining_seconds<=elapsed THEN PERFORM public.finalize_academy_assessment(s.id,s.user_id,NULL,NULL); done:=done+1; END IF;
END LOOP;
RETURN done;
END;
$function$;
REVOKE ALL ON FUNCTION public.submit_expired_assessments_for(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_expired_assessments_for(uuid) TO service_role;
SELECT cron.unschedule('submit-expired-assessments');