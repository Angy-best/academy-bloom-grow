DO $$
DECLARE d text; n text;
BEGIN
  d := pg_get_functiondef('public.start_academy_assessment(uuid)'::regprocedure);
  n := replace(d, '(cardinality(options)<>4 OR correct_index NOT BETWEEN 0 AND 3)', '((free AND cardinality(options)<>4) OR (NOT free AND cardinality(options) NOT BETWEEN 2 AND 8) OR correct_index<0 OR correct_index>=cardinality(options))');
  IF n = d THEN RAISE EXCEPTION 'start_academy_assessment pattern not found'; END IF;
  EXECUTE n;
  d := pg_get_functiondef('public.save_academy_answers(uuid,integer[],boolean,boolean)'::regprocedure);
  n := replace(d, 'v NOT BETWEEN -1 AND 3', 'v NOT BETWEEN -1 AND 7');
  IF n = d THEN RAISE EXCEPTION 'save_academy_answers pattern not found'; END IF;
  EXECUTE n;
  d := pg_get_functiondef('public.submit_academy_assessment(uuid,integer[])'::regprocedure);
  n := replace(d, 'v NOT BETWEEN -1 AND 3', 'v NOT BETWEEN -1 AND 7');
  IF n = d THEN RAISE EXCEPTION 'submit_academy_assessment pattern not found'; END IF;
  EXECUTE n;
END $$;