CREATE TABLE public.payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE, amount_ngn integer NOT NULL CHECK (amount_ngn >= 0), status text NOT NULL DEFAULT 'paid' CHECK (status IN ('pending','paid','refunded')), paid_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_payments_read ON public.payments FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX payments_paid_at_idx ON public.payments(paid_at);