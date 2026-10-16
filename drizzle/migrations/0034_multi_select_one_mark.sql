CREATE OR REPLACE FUNCTION public.finalize_academy_assessment(target_session uuid, target_user uuid, answers integer[], answer_texts text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.assessment_sessions; q public.quizzes; p public.programs; a public.quiz_attempts; c public.certificates; who public.profiles; n integer; correct numeric; pct integer; did_pass boolean; free boolean; release_at timestamptz; retry_time timestamptz; category text; number integer; submitted integer[]; texts text[]; scored integer;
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
-- Every question is out of 2 marks (paper total = 2 x questions). Multi-select questions carry only 1 mark, split equally across their correct options. Open responses earn 0 automatically.
SELECT coalesce(sum(CASE coalesce(x.v->>'qtype','single') WHEN 'open' THEN 0 WHEN 'text' THEN 2*(public.normalize_answer(texts[x.i])<>'' AND public.normalize_answer(texts[x.i]) IN (SELECT public.normalize_answer(e) FROM jsonb_array_elements_text(coalesce(x.v->'accepted','[]'::jsonb)) e))::integer WHEN 'multiple' THEN CASE WHEN submitted[x.i]>0 THEN (SELECT count(*) FROM generate_series(0,30) b WHERE b.b<jsonb_array_length(x.v->'options') AND ((submitted[x.i]>>b.b)&1)=1 AND (((x.v->>'correct_mask')::integer>>b.b)&1)=1)::numeric/nullif((SELECT count(*) FROM generate_series(0,30) b WHERE b.b<jsonb_array_length(x.v->'options') AND (((x.v->>'correct_mask')::integer>>b.b)&1)=1),0) ELSE 0 END ELSE 2*((x.v->>'correct_index')::integer=submitted[x.i])::integer END),0), count(*) FILTER (WHERE coalesce(x.v->>'qtype','single')<>'open') INTO correct,scored FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i);
pct:=CASE WHEN n=0 THEN 0 ELSE floor(correct*100.0/(2*n)) END;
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