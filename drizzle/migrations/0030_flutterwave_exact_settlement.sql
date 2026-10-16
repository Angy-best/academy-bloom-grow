CREATE OR REPLACE FUNCTION public.settle_flutterwave_payment(target_tx_ref text, outcome text, verified_amount integer, verified_currency text, transaction_id text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE pay public.payments; tid text := nullif(btrim(coalesce(transaction_id,'')),'');
BEGIN
  SELECT * INTO pay FROM payments WHERE tx_ref = target_tx_ref FOR UPDATE;
  IF pay.id IS NULL THEN RAISE EXCEPTION 'Payment reference not found.'; END IF;
  IF pay.status <> 'pending' THEN RETURN pay.status; END IF;
  IF outcome = 'paid' THEN
    IF verified_currency IS DISTINCT FROM pay.currency OR verified_amount IS DISTINCT FROM pay.amount_ngn OR tid IS NULL OR tid !~ '^[0-9]{1,20}$' THEN
      RAISE EXCEPTION 'Verified payment details do not match.';
    END IF;
    UPDATE payments SET status = 'paid', paid_at = now(), provider_transaction_id = tid, updated_at = now() WHERE id = pay.id;
    INSERT INTO enrollments(user_id, program_id) VALUES (pay.user_id, pay.program_id) ON CONFLICT (user_id, program_id) DO NOTHING;
    RETURN 'paid';
  ELSIF outcome IN ('failed','cancelled') THEN
    UPDATE payments SET status = outcome, provider_transaction_id = coalesce(tid, provider_transaction_id), updated_at = now() WHERE id = pay.id;
    RETURN outcome;
  END IF;
  RETURN pay.status;
END $$;
REVOKE ALL ON FUNCTION public.settle_flutterwave_payment(text,text,integer,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_flutterwave_payment(text,text,integer,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.guard_paid_enrollment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM programs WHERE id = NEW.program_id AND (fee_ngn > 0 OR catalog_section='featured') AND payments_required)
 AND NOT EXISTS (SELECT 1 FROM payments WHERE user_id=NEW.user_id AND program_id=NEW.program_id AND status='paid' AND mode=current_payment_mode()) THEN
   RAISE EXCEPTION 'Verified payment is required.';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_paid_enrollment() FROM PUBLIC, anon, authenticated;