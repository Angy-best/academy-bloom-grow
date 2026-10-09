CREATE OR REPLACE FUNCTION public.new_free_certificate_id() RETURNS text LANGUAGE plpgsql SET search_path=public AS $$
DECLARE candidate text;
BEGIN
 LOOP
  candidate := (((('x'||substr(replace(gen_random_uuid()::text,'-',''),1,15))::bit(60)::bigint % 900000000000000000) + 100000000000000000)::text) || lpad((('x'||substr(replace(gen_random_uuid()::text,'-',''),1,8))::bit(32)::bigint)::text,10,'0');
  EXIT WHEN NOT EXISTS(SELECT 1 FROM public.certificates WHERE certificate_id=candidate);
 END LOOP;
 RETURN candidate;
END;
$$;
REVOKE ALL ON FUNCTION public.new_free_certificate_id() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.new_free_certificate_id() TO service_role;