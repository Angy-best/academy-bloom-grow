ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS country text;

CREATE OR REPLACE FUNCTION public.create_academy_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
BEGIN
INSERT INTO public.profiles(id,first_name,last_name,email,phone,country) VALUES (NEW.id, left(coalesce(nullif(NEW.raw_user_meta_data->>'first_name',''),'Academy'),100),left(coalesce(nullif(NEW.raw_user_meta_data->>'last_name',''),'User'),100),NEW.email,left(NEW.raw_user_meta_data->>'phone',30),left(nullif(NEW.raw_user_meta_data->>'country',''),80));
RETURN NEW; END; $f$;

DO $$
DECLARE d text; n text;
BEGIN
  d := pg_get_functiondef('public.start_academy_assessment(uuid)'::regprocedure);
  n := replace(d, 'CASE WHEN paused THEN 0 ELSE least(30,greatest(0,extract(epoch FROM now()-clock_updated_at)::integer)) END',
    'CASE WHEN NOT (paused OR now()-clock_updated_at>interval ''45 seconds'') THEN least(30,greatest(0,extract(epoch FROM now()-clock_updated_at)::integer)) WHEN free THEN 0 ELSE greatest(0,extract(epoch FROM now()-clock_updated_at)::integer-1200) END');
  IF n = d THEN RAISE EXCEPTION 'start pattern not found'; END IF;
  EXECUTE n;
  d := pg_get_functiondef('public.save_academy_answers(uuid,integer[],boolean,boolean)'::regprocedure);
  n := replace(d, 'elapsed:=CASE WHEN s.paused THEN 0 ELSE least(30,greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer)) END;',
    'elapsed:=CASE WHEN NOT (s.paused OR now()-s.clock_updated_at>interval ''45 seconds'') THEN least(30,greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer)) WHEN (SELECT pr.fee_ngn=0 AND pr.catalog_section<>''featured'' FROM quizzes qz JOIN programs pr ON pr.id=qz.program_id WHERE qz.id=s.quiz_id) THEN 0 ELSE greatest(0,extract(epoch FROM now()-s.clock_updated_at)::integer-1200) END;');
  IF n = d THEN RAISE EXCEPTION 'save pattern not found'; END IF;
  EXECUTE n;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_attempt_score(target_attempt uuid, new_score integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE a public.quiz_attempts; p public.programs; c public.certificates; who public.profiles; ok boolean; cat text;
BEGIN
IF new_score IS NULL OR new_score NOT BETWEEN 0 AND 100 THEN RAISE EXCEPTION 'Score must be between 0 and 100.'; END IF;
SELECT * INTO a FROM quiz_attempts WHERE id=target_attempt FOR UPDATE;
IF a.id IS NULL THEN RAISE EXCEPTION 'Result not found.'; END IF;
IF a.result_available_at<=now() THEN RAISE EXCEPTION 'This result has already been shown to the learner.'; END IF;
SELECT pr.* INTO p FROM programs pr JOIN quizzes q ON q.program_id=pr.id WHERE q.id=a.quiz_id;
cat:=CASE WHEN p.catalog_section='featured' THEN 'featured' WHEN p.fee_ngn=0 THEN 'free' ELSE 'paid' END;
ok:=new_score>=70;
UPDATE quiz_attempts SET score=new_score,passed=ok,retry_at=CASE WHEN ok THEN NULL ELSE result_available_at+CASE WHEN cat='featured' THEN interval '1 week' WHEN cat='free' THEN interval '2 weeks' ELSE interval '4 weeks' END END WHERE id=a.id;
SELECT * INTO c FROM certificates WHERE user_id=a.user_id AND program_id=p.id AND available_at>now() ORDER BY available_at DESC LIMIT 1;
IF ok THEN
  IF c.id IS NOT NULL THEN UPDATE certificates SET exam_score=new_score WHERE id=c.id;
  ELSIF NOT EXISTS(SELECT 1 FROM certificates WHERE user_id=a.user_id AND program_id=p.id AND status='Valid') THEN
    SELECT * INTO who FROM profiles WHERE id=a.user_id;
    INSERT INTO certificates(user_id,program_id,certificate_id,holder_name,certification,exam_score,available_at,issued_at) VALUES(a.user_id,p.id,'SCA-PFA-'||to_char(a.result_available_at,'YYYY')||'-'||lpad(nextval('public.professional_certificate_serial')::text,5,'0'),who.first_name||' '||who.last_name,p.title,new_score,a.result_available_at,a.result_available_at::date) RETURNING * INTO c;
    UPDATE assessment_sessions SET certificate_row_id=c.id WHERE attempt_id=a.id;
  END IF;
ELSIF c.id IS NOT NULL THEN
  UPDATE assessment_sessions SET certificate_row_id=NULL WHERE certificate_row_id=c.id;
  DELETE FROM certificates WHERE id=c.id;
END IF;
END; $f$;
REVOKE ALL ON FUNCTION public.admin_set_attempt_score(uuid,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_attempt_score(uuid,integer) TO service_role;