REVOKE ALL ON public.quiz_questions, public.quizzes, public.assessment_sessions, public.course_modules, public.course_lessons, public.curriculum_jobs, public.academy_job_config FROM anon, authenticated;
REVOKE ALL ON public.profiles, public.programs, public.enrollments, public.certificates, public.quiz_attempts, public.lesson_progress, public.module_quiz_progress, public.payments FROM anon, authenticated;
GRANT SELECT ON public.programs TO anon, authenticated;
GRANT SELECT ON public.profiles, public.enrollments, public.certificates, public.quiz_attempts, public.lesson_progress, public.module_quiz_progress, public.payments TO authenticated;
GRANT INSERT ON public.enrollments TO authenticated;
GRANT UPDATE (phone) ON public.profiles TO authenticated;

CREATE TABLE public.admin_login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_login_attempts TO service_role;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX admin_login_attempts_time ON public.admin_login_attempts(attempted_at);