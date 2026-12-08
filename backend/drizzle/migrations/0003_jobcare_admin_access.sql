CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
GRANT USAGE ON TYPE public.app_role TO authenticated, service_role;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT unique_user_role UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.profiles ADD COLUMN email text NOT NULL DEFAULT '';
GRANT SELECT (email) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF _user_id IS DISTINCT FROM auth.uid() AND auth.role() <> 'service_role' THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY user_roles_read_self_or_admin ON public.user_roles FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY profiles_read_admin ON public.profiles FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY jobs_read_admin ON public.jobs FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY jobs_create_admin ON public.jobs FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY jobs_edit_admin ON public.jobs FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY jobs_remove_admin ON public.jobs FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY candidates_manage_admin ON public.candidates FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY applications_manage_admin ON public.applications FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY candidate_unlocks_manage_admin ON public.candidate_unlocks FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY payment_orders_read_admin ON public.payment_orders FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY invoices_manage_admin ON public.invoices FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

GRANT INSERT (name, role, city, area, experience, expected_salary, skills, phone, available_in_database),
  UPDATE (name, role, city, area, experience, expected_salary, skills, phone, available_in_database), DELETE
  ON public.candidates TO authenticated;
GRANT INSERT (job_id, candidate_id, status, applied_at, consent_at, consent_version), DELETE
  ON public.applications TO authenticated;
GRANT INSERT (employer_id, candidate_id), DELETE ON public.candidate_unlocks TO authenticated;
GRANT INSERT (employer_id, payment_order_id, number, plan, amount, status, created_at),
  UPDATE (payment_order_id, number, plan, amount, status), DELETE ON public.invoices TO authenticated;

CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, company, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), ''),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'company'), ''), ''),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'phone'), ''), '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_profile_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  UPDATE public.profiles SET email = COALESCE(NEW.email, ''), updated_at = now() WHERE id = NEW.id;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.sync_profile_email() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER sync_jobcare_profile_email
AFTER UPDATE OF email ON auth.users
FOR EACH ROW WHEN (OLD.email IS DISTINCT FROM NEW.email)
EXECUTE FUNCTION public.sync_profile_email();

CREATE OR REPLACE FUNCTION public.assign_default_jobcare_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.assign_default_jobcare_role() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER assign_jobcare_user_role_after_signup
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.assign_default_jobcare_role();

INSERT INTO public.user_roles (user_id, role)
SELECT p.id, 'user'::public.app_role FROM public.profiles p
ON CONFLICT (user_id, role) DO NOTHING;

CREATE OR REPLACE FUNCTION public.list_admin_candidates()
RETURNS TABLE (id uuid, legacy_id bigint, name text, role text, city text, area text, experience text, expected_salary text, skills jsonb, phone text, available_in_database boolean, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.id, c.legacy_id, c.name, c.role, c.city, c.area, c.experience, c.expected_salary, c.skills, c.phone, c.available_in_database, c.created_at
  FROM public.candidates c ORDER BY c.created_at DESC;
END;
$function$;
REVOKE ALL ON FUNCTION public.list_admin_candidates() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_admin_candidates() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_admin_applications()
RETURNS TABLE (id uuid, legacy_id bigint, job_id uuid, job_title text, candidate_id uuid, candidate_name text, candidate_role text, candidate_phone text, status text, applied_at timestamptz, consent_at timestamptz, consent_version text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT a.id, a.legacy_id, j.id, j.title, c.id, c.name, c.role, c.phone, a.status, a.applied_at, a.consent_at, a.consent_version
  FROM public.applications a
  JOIN public.jobs j ON j.id = a.job_id
  JOIN public.candidates c ON c.id = a.candidate_id
  ORDER BY a.applied_at DESC;
END;
$function$;
REVOKE ALL ON FUNCTION public.list_admin_applications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_admin_applications() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_employer_credits(
  p_user_id uuid,
  p_job_credits integer,
  p_db_credits integer,
  p_active_slots integer,
  p_unlimited_until date
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;
  IF p_job_credits < 0 OR p_db_credits < 0 OR p_active_slots < 0 THEN
    RAISE EXCEPTION 'Credit balances and slots cannot be negative.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.profiles
  SET job_credits = p_job_credits, db_credits = p_db_credits,
      active_slots = p_active_slots, unlimited_until = p_unlimited_until, updated_at = now()
  WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employer account was not found.' USING ERRCODE = 'P0002';
  END IF;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_update_employer_credits(uuid, integer, integer, integer, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_employer_credits(uuid, integer, integer, integer, date) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(p_user_id uuid, p_role public.app_role, p_granted boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_admin_count integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;
  IF p_role = 'admin' AND NOT p_granted THEN
    IF p_user_id = auth.uid() THEN
      RAISE EXCEPTION 'You cannot remove your own administrator access.' USING ERRCODE = '22023';
    END IF;
    SELECT count(*) INTO v_admin_count FROM public.user_roles WHERE role = 'admin';
    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'At least one administrator must remain.' USING ERRCODE = '22023';
    END IF;
  END IF;
  IF p_granted THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (p_user_id, p_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    DELETE FROM public.user_roles WHERE user_id = p_user_id AND role = p_role;
  END IF;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_set_user_role(uuid, public.app_role, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, public.app_role, boolean) TO authenticated;