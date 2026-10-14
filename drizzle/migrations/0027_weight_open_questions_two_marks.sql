DO $mig$ DECLARE d text; BEGIN
d:=pg_get_functiondef('public.submit_academy_assessment'::regproc);
IF position('floor(correct*100.0/scored)' in d)=0 THEN RAISE EXCEPTION 'scoring expression not found'; END IF;
d:=replace(d,'floor(correct*100.0/scored)','floor(correct*greatest(0,100-4*(n-scored))::numeric/scored)');
EXECUTE d;
END $mig$;