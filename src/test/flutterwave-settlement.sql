-- Execute as privileged SQL. The final exception deliberately rolls back every change.
DO $$ DECLARE uid uuid; pid uuid := 'a1000000-0000-4000-8000-000000000002'; ref text; outcome text; BEGIN
SELECT id INTO uid FROM profiles LIMIT 1; DELETE FROM enrollments WHERE user_id=uid AND program_id=pid;
ref:='SCA-'||gen_random_uuid(); INSERT INTO payments(user_id,program_id,amount_ngn,status,tx_ref,mode) VALUES(uid,pid,160000,'pending',ref,'test');
BEGIN INSERT INTO enrollments(user_id,program_id) VALUES(uid,pid); RAISE EXCEPTION 'Unpaid enrollment accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Verified payment is required.' THEN RAISE; END IF; END;
SELECT settle_flutterwave_payment(ref,'pending',160000,'NGN','') INTO outcome; IF outcome<>'pending' THEN RAISE EXCEPTION 'Pending settled'; END IF;
BEGIN PERFORM settle_flutterwave_payment(ref,'paid',159999,'NGN','7001'); RAISE EXCEPTION 'Underpayment accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Verified payment details do not match.' THEN RAISE; END IF; END;
BEGIN PERFORM settle_flutterwave_payment(ref,'paid',160000,'USD','7001'); RAISE EXCEPTION 'Wrong currency accepted'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Verified payment details do not match.' THEN RAISE; END IF; END;
SELECT settle_flutterwave_payment(ref,'paid',160000,'NGN','7001') INTO outcome;
IF outcome<>'paid' THEN RAISE EXCEPTION 'Paid not settled'; END IF;
IF NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=uid AND program_id=pid) THEN RAISE EXCEPTION 'Not enrolled'; END IF;
PERFORM settle_flutterwave_payment(ref,'failed',160000,'NGN','7001'); IF (SELECT status FROM payments WHERE tx_ref=ref)<>'paid' THEN RAISE EXCEPTION 'Paid overwritten'; END IF;
ref:='SCA-'||gen_random_uuid(); INSERT INTO payments(user_id,program_id,amount_ngn,status,tx_ref,mode) VALUES(uid,pid,160000,'pending',ref,'test'); SELECT settle_flutterwave_payment(ref,'failed',160000,'NGN','7002') INTO outcome; IF outcome<>'failed' THEN RAISE EXCEPTION 'Failed not recorded'; END IF;
ref:='SCA-'||gen_random_uuid(); INSERT INTO payments(user_id,program_id,amount_ngn,status,tx_ref,mode) VALUES(uid,pid,160000,'pending',ref,'test'); SELECT settle_flutterwave_payment(ref,'cancelled',0,'NGN','') INTO outcome; IF outcome<>'cancelled' THEN RAISE EXCEPTION 'Cancelled not recorded'; END IF;
IF has_function_privilege('authenticated','public.settle_flutterwave_payment(text,text,integer,text,text)','EXECUTE') OR has_table_privilege('authenticated','public.payments','INSERT') THEN RAISE EXCEPTION 'Learner privileges unsafe'; END IF;
RAISE EXCEPTION 'ALL_SETTLEMENT_CHECKS_PASSED_ROLLED_BACK'; END $$;