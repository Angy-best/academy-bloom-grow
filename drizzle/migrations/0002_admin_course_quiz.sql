ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE public.course_modules (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE, title text NOT NULL, sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.course_modules TO service_role;
ALTER TABLE public.course_modules ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.course_lessons (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), module_id uuid NOT NULL REFERENCES public.course_modules(id) ON DELETE CASCADE, title text NOT NULL, content_type text NOT NULL DEFAULT 'text' CHECK (content_type IN ('text','video','pdf','presentation','file')), body text, file_path text, file_name text, sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.course_lessons TO service_role;
ALTER TABLE public.course_lessons ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.quizzes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE, module_id uuid REFERENCES public.course_modules(id) ON DELETE CASCADE, kind text NOT NULL CHECK (kind IN ('module','final')), title text NOT NULL, pass_mark integer NOT NULL DEFAULT 70 CHECK (pass_mark BETWEEN 0 AND 100), time_limit_minutes integer CHECK (time_limit_minutes IS NULL OR time_limit_minutes > 0), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.quizzes TO service_role;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.quiz_questions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE, prompt text NOT NULL, options text[] NOT NULL, correct_index integer NOT NULL CHECK (correct_index >= 0), sort_order integer NOT NULL DEFAULT 0);
GRANT ALL ON public.quiz_questions TO service_role;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.quiz_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, score integer NOT NULL CHECK (score BETWEEN 0 AND 100), passed boolean NOT NULL, completed_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.quiz_attempts TO service_role;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_attempts_read ON public.quiz_attempts FOR SELECT TO authenticated USING (user_id = auth.uid());
GRANT SELECT ON public.quiz_attempts TO authenticated;

GRANT ALL ON public.programs TO service_role;
GRANT ALL ON public.enrollments TO service_role;
GRANT ALL ON public.certificates TO service_role;
GRANT ALL ON public.profiles TO service_role;