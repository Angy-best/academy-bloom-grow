DO $$
DECLARE d text; n text;
BEGIN
  d := pg_get_functiondef('public.start_academy_assessment(uuid)'::regprocedure);
  n := replace(d, 'THEN 50 ELSE 5 END', 'THEN 30 ELSE 5 END');
  IF n = d THEN RAISE EXCEPTION 'pattern not found'; END IF;
  EXECUTE n;
END $$;