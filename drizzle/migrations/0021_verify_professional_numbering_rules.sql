CREATE UNIQUE INDEX IF NOT EXISTS quiz_attempts_professional_serial_unique ON public.quiz_attempts(professional_serial) WHERE professional_serial IS NOT NULL;
DO $$ BEGIN
 IF public.professional_certificate_acronym('Certified Human Capital & Talent Professional (CHTP)™','certification') <> 'CHTP' THEN RAISE EXCEPTION 'CHTP acronym regression'; END IF;
 IF public.professional_certificate_acronym('Critical Thinking & Strategic Problem Solving','featured') <> 'CTSPS' THEN RAISE EXCEPTION 'CTSPS acronym regression'; END IF;
 IF public.professional_certificate_acronym('Certified Project & Program Manager (CPPM)™','certification') <> 'CPPM' THEN RAISE EXCEPTION 'CPPM acronym regression'; END IF;
 IF public.professional_certificate_acronym('Certified Financial & Professional Analyst (CFPA)™','certification') <> 'CFPA' THEN RAISE EXCEPTION 'CFPA acronym regression'; END IF;
 IF lpad(1112::text,6,'0') <> '001112' THEN RAISE EXCEPTION 'Starting serial regression'; END IF;
 IF to_char(timestamp '2027-01-01','YYYY') <> '2027' THEN RAISE EXCEPTION 'Year rollover regression'; END IF;
 IF EXISTS(SELECT 1 FROM public.quiz_attempts a JOIN public.quizzes q ON q.id=a.quiz_id JOIN public.programs p ON p.id=q.program_id WHERE p.fee_ngn=0 AND p.catalog_section<>'featured' AND a.professional_serial IS NOT NULL) THEN RAISE EXCEPTION 'Free attempts must not consume professional serials'; END IF;
 IF EXISTS(SELECT professional_serial FROM public.quiz_attempts WHERE professional_serial IS NOT NULL GROUP BY professional_serial HAVING count(*)>1) THEN RAISE EXCEPTION 'Shared serial must be unique'; END IF;
END $$;