CREATE OR REPLACE FUNCTION public.delete_learner_program_progress(target_program uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
IF NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=auth.uid() AND program_id=target_program) THEN RAISE EXCEPTION 'Learning programme not found.'; END IF;
DELETE FROM assessment_sessions WHERE user_id=auth.uid() AND attempt_id IS NULL AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=target_program);
DELETE FROM module_quiz_progress WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=target_program);
DELETE FROM lesson_progress WHERE user_id=auth.uid() AND lesson_id IN (SELECT l.id FROM course_lessons l JOIN course_modules m ON m.id=l.module_id WHERE m.program_id=target_program);
DELETE FROM enrollments WHERE user_id=auth.uid() AND program_id=target_program;
END; $$;
COMMENT ON FUNCTION public.delete_learner_program_progress(uuid) IS 'Removes enrollment and learning progress but preserves submitted final attempts and certificates so retry restrictions cannot be bypassed by re-enrollment.';