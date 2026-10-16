GRANT ALL ON public.payments TO service_role;
ALTER POLICY own_enrollments_insert ON public.enrollments WITH CHECK (user_id = auth.uid() AND status = 'Enrolled' AND progress = 0 AND EXISTS (SELECT 1 FROM public.programs WHERE programs.id = enrollments.program_id AND programs.published AND programs.fee_ngn = 0 AND programs.catalog_section <> 'featured'));
CREATE OR REPLACE FUNCTION public.guard_paid_enrollment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM programs WHERE id = NEW.program_id AND (fee_ngn > 0 OR catalog_section='featured') AND payments_required) AND NOT EXISTS (SELECT 1 FROM payments WHERE user_id=NEW.user_id AND program_id=NEW.program_id AND status='paid' AND mode=current_payment_mode()) THEN RAISE EXCEPTION 'Verified payment is required.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER require_payment_for_new_enrollment BEFORE INSERT ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.guard_paid_enrollment();