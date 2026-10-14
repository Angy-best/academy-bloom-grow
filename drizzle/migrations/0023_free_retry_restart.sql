CREATE OR REPLACE FUNCTION public.restart_free_course(target_program uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p public.programs; last_attempt public.quiz_attempts; taken integer;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO p FROM programs WHERE id=target_program AND published AND deleted_at IS NULL;
IF p.id IS NULL OR NOT (p.fee_ngn=0 AND p.catalog_section<>'featured') THEN RAISE EXCEPTION 'Course unavailable.'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p.id::text,0));
SELECT * INTO last_attempt FROM quiz_attempts WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id AND kind='final') ORDER BY completed_at DESC LIMIT 1;
SELECT count(*) INTO taken FROM quiz_attempts WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id AND kind='final');
IF last_attempt.id IS NULL OR last_attempt.passed OR taken>=2 THEN RAISE EXCEPTION 'A retry is not available for this course.'; END IF;
IF last_attempt.retry_at>now() THEN RAISE EXCEPTION 'You can retry this course on %.',to_char(last_attempt.retry_at,'DD Mon YYYY'); END IF;
DELETE FROM assessment_sessions WHERE user_id=auth.uid() AND attempt_id IS NULL AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id);
DELETE FROM module_quiz_progress WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id);
DELETE FROM lesson_progress WHERE user_id=auth.uid() AND lesson_id IN (SELECT l.id FROM course_lessons l JOIN course_modules m ON m.id=l.module_id WHERE m.program_id=p.id);
INSERT INTO enrollments(user_id,program_id) VALUES(auth.uid(),p.id) ON CONFLICT(user_id,program_id) DO UPDATE SET status='Enrolled',progress=0;
END; $$;
REVOKE ALL ON FUNCTION public.restart_free_course(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.restart_free_course(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.block_free_retake_after_pass() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
IF NEW.attempt_id IS NULL AND EXISTS(SELECT 1 FROM quizzes q JOIN programs p ON p.id=q.program_id WHERE q.id=NEW.quiz_id AND q.kind='final' AND p.fee_ngn=0 AND p.catalog_section<>'featured')
 AND EXISTS(SELECT 1 FROM quiz_attempts a JOIN quizzes q2 ON q2.id=a.quiz_id WHERE a.user_id=NEW.user_id AND a.passed AND q2.program_id=(SELECT program_id FROM quizzes WHERE id=NEW.quiz_id) AND q2.kind='final') THEN
 RAISE EXCEPTION 'You have already passed this course. View your certificate in My Certificates.';
END IF;
RETURN NEW; END; $$;
CREATE TRIGGER block_free_retake_after_pass BEFORE INSERT ON public.assessment_sessions FOR EACH ROW EXECUTE FUNCTION public.block_free_retake_after_pass();