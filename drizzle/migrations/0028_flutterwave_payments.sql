ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS tx_ref text,
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'flutterwave',
  ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'test',
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'NGN',
  ADD COLUMN IF NOT EXISTS provider_transaction_id text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.payments ALTER COLUMN status SET DEFAULT 'pending';
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE public.payments ADD CONSTRAINT payments_status_check CHECK (status IN ('pending','paid','failed','cancelled','refunded'));
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_mode_check;
ALTER TABLE public.payments ADD CONSTRAINT payments_mode_check CHECK (mode IN ('test','live'));
CREATE UNIQUE INDEX IF NOT EXISTS payments_tx_ref_key ON public.payments(tx_ref) WHERE tx_ref IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS payments_provider_tx_key ON public.payments(mode, provider_transaction_id) WHERE provider_transaction_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.payment_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  mode text NOT NULL DEFAULT 'test' CHECK (mode IN ('test','live')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.payment_settings TO service_role;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.payment_settings(id, mode) VALUES (true, 'test') ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.current_payment_mode()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT coalesce((SELECT mode FROM payment_settings WHERE id), 'test') $$;
REVOKE ALL ON FUNCTION public.current_payment_mode() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_payment_mode() TO service_role;

-- Records the provider-verified outcome; enrollment happens only for a verified successful payment.
CREATE OR REPLACE FUNCTION public.settle_flutterwave_payment(target_tx_ref text, outcome text, verified_amount integer, verified_currency text, transaction_id text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE pay public.payments;
BEGIN
  SELECT * INTO pay FROM payments WHERE tx_ref = target_tx_ref FOR UPDATE;
  IF pay.id IS NULL THEN RAISE EXCEPTION 'Payment reference not found.'; END IF;
  IF pay.status IN ('paid','refunded') THEN RETURN pay.status; END IF;
  IF outcome = 'paid' THEN
    IF verified_currency <> pay.currency OR verified_amount < pay.amount_ngn OR transaction_id IS NULL THEN
      RAISE EXCEPTION 'Verified payment details do not match.';
    END IF;
    UPDATE payments SET status = 'paid', paid_at = now(), provider_transaction_id = transaction_id, updated_at = now() WHERE id = pay.id;
    INSERT INTO enrollments(user_id, program_id) VALUES (pay.user_id, pay.program_id) ON CONFLICT (user_id, program_id) DO NOTHING;
    RETURN 'paid';
  ELSIF outcome IN ('failed','cancelled') THEN
    UPDATE payments SET status = outcome, provider_transaction_id = coalesce(transaction_id, provider_transaction_id), updated_at = now() WHERE id = pay.id;
    RETURN outcome;
  END IF;
  RETURN pay.status;
END $$;
REVOKE ALL ON FUNCTION public.settle_flutterwave_payment(text,text,integer,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_flutterwave_payment(text,text,integer,text,text) TO service_role;

UPDATE public.programs SET payments_required = true WHERE (fee_ngn > 0 OR catalog_section = 'featured') AND deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.start_academy_assessment(target_quiz uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE q public.quizzes; p public.programs; s public.assessment_sessions; last_attempt public.quiz_attempts; total integer; items jsonb; free boolean; ticket uuid; taken integer;
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.'; END IF;
SELECT * INTO q FROM quizzes WHERE id=target_quiz;
SELECT * INTO p FROM programs WHERE id=q.program_id AND published AND deleted_at IS NULL;
IF p.id IS NULL THEN RAISE EXCEPTION 'Assessment unavailable.'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p.id::text,0));
free:=p.fee_ngn=0 AND p.catalog_section<>'featured';
SELECT * INTO s FROM assessment_sessions WHERE user_id=auth.uid() AND quiz_id=q.id AND attempt_id IS NULL ORDER BY started_at DESC LIMIT 1 FOR UPDATE;
IF s.id IS NULL THEN
IF q.kind='final' THEN
SELECT * INTO last_attempt FROM quiz_attempts WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id AND kind='final') ORDER BY completed_at DESC LIMIT 1;
IF last_attempt.id IS NOT NULL THEN
IF last_attempt.result_available_at>now() THEN RAISE EXCEPTION 'Your result will be available in My Certificates in 3 days after submission.'; END IF;
IF free THEN
SELECT count(*) INTO taken FROM quiz_attempts WHERE user_id=auth.uid() AND quiz_id IN (SELECT id FROM quizzes WHERE program_id=p.id AND kind='final');
IF taken>=2 THEN RAISE EXCEPTION 'You have used the maximum of 2 attempts for this free course.'; END IF;
ELSIF last_attempt.passed AND NOT (p.catalog_section='featured' AND last_attempt.score<90) THEN
RAISE EXCEPTION 'You have already passed this certification. View your certificate in My Certificates.';
END IF;
IF NOT last_attempt.passed AND last_attempt.retry_at>now() THEN RAISE EXCEPTION 'You can try this certification again on %.',to_char(last_attempt.retry_at,'DD Mon YYYY'); END IF;
END IF;
END IF;
IF NOT free AND p.payments_required THEN
SELECT pay.id INTO ticket FROM payments pay WHERE pay.user_id=auth.uid() AND pay.program_id=p.id AND pay.status='paid' AND pay.mode=current_payment_mode() AND pay.amount_ngn>=p.fee_ngn AND NOT EXISTS(SELECT 1 FROM assessment_sessions ss WHERE ss.payment_id=pay.id) AND NOT EXISTS(SELECT 1 FROM quiz_attempts aa WHERE aa.payment_id=pay.id) ORDER BY pay.paid_at LIMIT 1;
IF ticket IS NULL THEN RAISE EXCEPTION 'A new payment is required before starting this assessment.'; END IF;
END IF;
IF NOT free THEN
IF q.kind<>'final' THEN RAISE EXCEPTION 'Assessment unavailable.'; END IF;
ELSIF q.kind='final' THEN
IF (SELECT count(*) FROM course_modules WHERE program_id=p.id)<>5 OR (SELECT count(*) FROM course_lessons l JOIN course_modules m ON m.id=l.module_id WHERE m.program_id=p.id)<>25 THEN RAISE EXCEPTION 'This free course is not ready for examination.'; END IF;
IF (SELECT count(*) FROM lesson_progress lp JOIN course_lessons l ON l.id=lp.lesson_id JOIN course_modules m ON m.id=l.module_id WHERE lp.user_id=auth.uid() AND m.program_id=p.id)<>25 OR (SELECT count(DISTINCT m.id) FROM course_modules m JOIN quizzes mq ON mq.module_id=m.id AND mq.kind='module' JOIN module_quiz_progress qp ON qp.quiz_id=mq.id AND qp.user_id=auth.uid() WHERE m.program_id=p.id)<>5 THEN RAISE EXCEPTION 'Complete the 25 lessons and all five module quizzes first.'; END IF;
ELSE
IF (SELECT count(*) FROM lesson_progress lp JOIN course_lessons l ON l.id=lp.lesson_id WHERE l.module_id=q.module_id AND lp.user_id=auth.uid())<>5 THEN RAISE EXCEPTION 'Complete this module''s five lessons first.'; END IF;
END IF;
SELECT count(*),jsonb_agg(jsonb_build_object('id',id,'prompt',prompt,'options',options,'correct_index',correct_index,'qtype',qtype,'correct_mask',correct_mask,'accepted',to_jsonb(accepted_answers)) ORDER BY sort_order,id) INTO total,items FROM quiz_questions WHERE quiz_id=q.id;
IF (free AND total<>(CASE WHEN q.kind='final' THEN 30 ELSE 5 END)) OR (NOT free AND (total<1 OR total>50)) OR EXISTS(SELECT 1 FROM quiz_questions WHERE quiz_id=q.id AND qtype IN ('single','truefalse') AND ((free AND cardinality(options)<>4) OR (NOT free AND cardinality(options) NOT BETWEEN 2 AND 8) OR correct_index<0 OR correct_index>=cardinality(options))) OR EXISTS(SELECT 1 FROM quiz_questions WHERE quiz_id=q.id AND ((free AND qtype<>'single') OR (qtype='multiple' AND (cardinality(options) NOT BETWEEN 2 AND 8 OR correct_mask<1 OR correct_mask>=(1<<cardinality(options)))) OR (qtype='text' AND cardinality(accepted_answers)=0))) THEN RAISE EXCEPTION 'Assessment questions are not ready.'; END IF;
INSERT INTO enrollments(user_id,program_id) VALUES(auth.uid(),p.id) ON CONFLICT(user_id,program_id) DO NOTHING;
INSERT INTO assessment_sessions(user_id,quiz_id,questions,saved_texts,saved_answers,remaining_seconds,payment_id) VALUES(auth.uid(),q.id,items,array_fill(''::text,ARRAY[total]),array_fill(-1,ARRAY[total]),CASE WHEN q.time_limit_minutes IS NULL THEN NULL ELSE q.time_limit_minutes*60 END,ticket) RETURNING * INTO s;
ELSE
UPDATE assessment_sessions SET remaining_seconds=CASE WHEN remaining_seconds IS NULL THEN NULL ELSE greatest(0,remaining_seconds-CASE WHEN NOT (paused OR now()-clock_updated_at>interval '45 seconds') THEN least(30,greatest(0,extract(epoch FROM now()-clock_updated_at)::integer)) WHEN free THEN 0 ELSE greatest(0,extract(epoch FROM now()-clock_updated_at)::integer-1200) END) END,clock_updated_at=now(),paused=false,interruption_count=interruption_count+CASE WHEN paused OR clock_updated_at<now()-interval '45 seconds' THEN 1 ELSE 0 END WHERE id=s.id RETURNING * INTO s;
END IF;
UPDATE enrollments SET status='In progress' WHERE user_id=auth.uid() AND program_id=p.id;
RETURN jsonb_build_object('session_id',s.id,'title',q.title,'kind',q.kind,'category',CASE WHEN p.catalog_section='featured' THEN 'featured' WHEN free THEN 'free' ELSE 'paid' END,'remaining_seconds',s.remaining_seconds,'deadline',NULL,'answers',s.saved_answers,'texts',to_jsonb(s.saved_texts),'questions',(SELECT jsonb_agg(v-'correct_index'-'correct_mask'-'accepted' ORDER BY i) FROM jsonb_array_elements(s.questions) WITH ORDINALITY x(v,i)));
END; $function$;