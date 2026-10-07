CREATE OR REPLACE FUNCTION public.delete_learner_program_progress(target_program uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in first.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.enrollments
    WHERE user_id = auth.uid()
      AND program_id = target_program
  ) THEN
    RAISE EXCEPTION 'Learning programme not found.';
  END IF;

  DELETE FROM public.assessment_sessions
  WHERE user_id = auth.uid()
    AND quiz_id IN (
      SELECT id FROM public.quizzes WHERE program_id = target_program
    );

  DELETE FROM public.quiz_attempts
  WHERE user_id = auth.uid()
    AND quiz_id IN (
      SELECT id FROM public.quizzes WHERE program_id = target_program
    );

  DELETE FROM public.lesson_progress
  WHERE user_id = auth.uid()
    AND lesson_id IN (
      SELECT l.id
      FROM public.course_lessons l
      JOIN public.course_modules m ON m.id = l.module_id
      WHERE m.program_id = target_program
    );

  DELETE FROM public.enrollments
  WHERE user_id = auth.uid()
    AND program_id = target_program;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_learner_program_progress(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_learner_program_progress(uuid) TO authenticated;