CREATE OR REPLACE FUNCTION public.featured_pass_retry_window() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
IF NEW.passed AND NEW.score<90 AND EXISTS(SELECT 1 FROM quizzes q JOIN programs p ON p.id=q.program_id WHERE q.id=NEW.quiz_id AND q.kind='final' AND p.catalog_section='featured') THEN
  NEW.retry_at:=NEW.result_available_at+interval '1 week';
END IF;
RETURN NEW; END; $$;
CREATE TRIGGER featured_pass_retry_window BEFORE INSERT OR UPDATE OF score,passed,result_available_at,retry_at ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.featured_pass_retry_window();
CREATE OR REPLACE FUNCTION public.block_early_retake() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE wait_until timestamptz;
BEGIN
IF NEW.attempt_id IS NULL THEN
  SELECT a.retry_at INTO wait_until FROM quiz_attempts a JOIN quizzes q ON q.id=a.quiz_id AND q.kind='final' WHERE a.user_id=NEW.user_id AND q.program_id=(SELECT program_id FROM quizzes WHERE id=NEW.quiz_id) AND (SELECT kind FROM quizzes WHERE id=NEW.quiz_id)='final' ORDER BY a.completed_at DESC LIMIT 1;
  IF wait_until>now() THEN RAISE EXCEPTION 'You can try this certification again on %.',to_char(wait_until,'DD Mon YYYY'); END IF;
END IF;
RETURN NEW; END; $$;
CREATE TRIGGER block_early_retake BEFORE INSERT ON public.assessment_sessions FOR EACH ROW EXECUTE FUNCTION public.block_early_retake();
UPDATE public.quiz_attempts a SET retry_at=a.result_available_at+interval '1 week' FROM public.quizzes q JOIN public.programs p ON p.id=q.program_id WHERE q.id=a.quiz_id AND q.kind='final' AND p.catalog_section='featured' AND a.passed AND a.score<90 AND a.retry_at IS NULL;