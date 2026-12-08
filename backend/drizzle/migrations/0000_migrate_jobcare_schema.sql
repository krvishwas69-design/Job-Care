CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  legacy_user_id bigint UNIQUE,
  full_name text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  job_credits integer NOT NULL DEFAULT 0 CHECK (job_credits >= 0),
  db_credits integer NOT NULL DEFAULT 15 CHECK (db_credits >= 0),
  active_slots integer NOT NULL DEFAULT 1 CHECK (active_slots >= 0),
  unlimited_until date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT (id, full_name, company, phone, job_credits, db_credits, active_slots, unlimited_until, created_at, updated_at), UPDATE (full_name, company, phone) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id bigint UNIQUE,
  employer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 300),
  category text NOT NULL DEFAULT 'General' CHECK (length(category) <= 50),
  job_type text NOT NULL DEFAULT 'Full Time' CHECK (length(job_type) <= 20),
  location text NOT NULL CHECK (length(location) BETWEEN 1 AND 200),
  min_salary integer NOT NULL DEFAULT 0 CHECK (min_salary >= 0),
  max_salary integer NOT NULL DEFAULT 0 CHECK (max_salary >= 0),
  openings integer NOT NULL DEFAULT 1 CHECK (openings >= 1),
  description text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'closed')),
  plan text NOT NULL DEFAULT '',
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (max_salary = 0 OR min_salary <= max_salary)
);
GRANT SELECT (id, employer_id, title, category, job_type, location, min_salary, max_salary, openings, description, company, status, plan, activated_at, created_at, updated_at), INSERT (employer_id, title, category, job_type, location, min_salary, max_salary, openings, description), UPDATE (title, category, job_type, location, min_salary, max_salary, openings, description), DELETE ON public.jobs TO authenticated;
GRANT ALL ON public.jobs TO service_role;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id bigint UNIQUE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  role text NOT NULL DEFAULT '' CHECK (length(role) <= 200),
  city text NOT NULL DEFAULT '' CHECK (length(city) <= 100),
  area text NOT NULL DEFAULT '' CHECK (length(area) <= 100),
  experience text NOT NULL DEFAULT '' CHECK (length(experience) <= 50),
  expected_salary text NOT NULL DEFAULT '' CHECK (length(expected_salary) <= 50),
  skills jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(skills) = 'array'),
  phone text NOT NULL CHECK (length(phone) BETWEEN 1 AND 20),
  available_in_database boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT (id, name, role, city, area, experience, expected_salary, skills, available_in_database, created_at) ON public.candidates TO authenticated;
GRANT ALL ON public.candidates TO service_role;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id bigint UNIQUE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'applied' CHECK (status IN ('applied', 'shortlisted', 'interviewed', 'hired', 'rejected')),
  applied_at timestamptz NOT NULL DEFAULT now(),
  consent_at timestamptz,
  consent_version text NOT NULL DEFAULT '',
  CONSTRAINT unique_application_per_job UNIQUE (job_id, candidate_id)
);
GRANT SELECT (id, job_id, candidate_id, status, applied_at, consent_at, consent_version), UPDATE (status) ON public.applications TO authenticated;
GRANT ALL ON public.applications TO service_role;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.candidate_unlocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id bigint UNIQUE,
  employer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT unique_unlock_per_employer UNIQUE (employer_id, candidate_id)
);
GRANT SELECT (id, employer_id, candidate_id, created_at) ON public.candidate_unlocks TO authenticated;
GRANT ALL ON public.candidate_unlocks TO service_role;
ALTER TABLE public.candidate_unlocks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.payment_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id bigint UNIQUE,
  employer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id text NOT NULL UNIQUE,
  plan text NOT NULL CHECK (length(plan) <= 40),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'captured', 'failed')),
  payment_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
GRANT SELECT (id, employer_id, order_id, plan, amount_paise, status, payment_id, created_at, paid_at) ON public.payment_orders TO authenticated;
GRANT ALL ON public.payment_orders TO service_role;
ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id bigint UNIQUE,
  employer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  payment_order_id uuid REFERENCES public.payment_orders(id) ON DELETE RESTRICT,
  number text NOT NULL DEFAULT '',
  plan text NOT NULL CHECK (length(plan) <= 100),
  amount integer NOT NULL CHECK (amount >= 0),
  status text NOT NULL DEFAULT 'Paid' CHECK (length(status) <= 10),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT (id, employer_id, payment_order_id, number, plan, amount, status, created_at) ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_read_self ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY jobs_read_owner ON public.jobs FOR SELECT TO authenticated USING (employer_id = auth.uid());
CREATE POLICY jobs_create_draft ON public.jobs FOR INSERT TO authenticated WITH CHECK (employer_id = auth.uid() AND status = 'draft');
CREATE POLICY jobs_edit_owner ON public.jobs FOR UPDATE TO authenticated USING (employer_id = auth.uid()) WITH CHECK (employer_id = auth.uid());
CREATE POLICY jobs_remove_owner ON public.jobs FOR DELETE TO authenticated USING (employer_id = auth.uid());
CREATE POLICY candidates_read_directory_or_owned_applications ON public.candidates FOR SELECT TO authenticated USING (
  available_in_database = true OR EXISTS (
    SELECT 1 FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = candidates.id AND j.employer_id = auth.uid()
  )
);
CREATE POLICY applications_read_owned_jobs ON public.applications FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.employer_id = auth.uid())
);
CREATE POLICY applications_update_owned_jobs ON public.applications FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.employer_id = auth.uid())
) WITH CHECK (status IN ('applied', 'shortlisted', 'interviewed', 'hired', 'rejected') AND EXISTS (
  SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.employer_id = auth.uid()
));
CREATE POLICY candidate_unlocks_read_self ON public.candidate_unlocks FOR SELECT TO authenticated USING (employer_id = auth.uid());
CREATE POLICY payment_orders_read_self ON public.payment_orders FOR SELECT TO authenticated USING (employer_id = auth.uid());
CREATE POLICY invoices_read_self ON public.invoices FOR SELECT TO authenticated USING (employer_id = auth.uid());

CREATE INDEX jobs_employer_status_created_idx ON public.jobs (employer_id, status, created_at DESC);
CREATE INDEX applications_job_status_applied_idx ON public.applications (job_id, status, applied_at DESC);
CREATE INDEX applications_candidate_idx ON public.applications (candidate_id);
CREATE INDEX candidates_directory_name_idx ON public.candidates (name) WHERE available_in_database = true;
CREATE INDEX candidate_unlocks_employer_idx ON public.candidate_unlocks (employer_id);
CREATE INDEX payment_orders_employer_created_idx ON public.payment_orders (employer_id, created_at DESC);
CREATE INDEX invoices_employer_created_idx ON public.invoices (employer_id, created_at DESC);

CREATE VIEW public.public_jobs WITH (security_barrier = true) AS
  SELECT id, title, category, job_type, location, min_salary, max_salary, openings, description, company, created_at
  FROM public.jobs
  WHERE status = 'active';
GRANT SELECT ON public.public_jobs TO anon, authenticated;
CREATE VIEW public.public_candidates WITH (security_barrier = true) AS
  SELECT id, name, role, city, area, experience, expected_salary, skills, created_at
  FROM public.candidates
  WHERE available_in_database = true;
GRANT SELECT ON public.public_candidates TO authenticated;

CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, full_name, company, phone)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), ''),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'company'), ''), ''),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'phone'), ''), '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_profile_for_auth_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created_jobcare_profile
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.create_profile_for_auth_user();

CREATE OR REPLACE FUNCTION public.set_job_company()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  SELECT p.company INTO NEW.company FROM public.profiles p WHERE p.id = NEW.employer_id;
  NEW.company := COALESCE(NEW.company, '');
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_job_company() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER set_job_company_before_insert
BEFORE INSERT ON public.jobs
FOR EACH ROW EXECUTE FUNCTION public.set_job_company();

CREATE OR REPLACE FUNCTION public.sync_profile_company_to_jobs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  UPDATE public.jobs SET company = NEW.company WHERE employer_id = NEW.id;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.sync_profile_company_to_jobs() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER sync_profile_company_after_update
AFTER UPDATE OF company ON public.profiles
FOR EACH ROW WHEN (OLD.company IS DISTINCT FROM NEW.company)
EXECUTE FUNCTION public.sync_profile_company_to_jobs();

CREATE OR REPLACE FUNCTION public.set_job_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_job_updated_at() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER set_job_updated_at_before_update
BEFORE UPDATE ON public.jobs
FOR EACH ROW EXECUTE FUNCTION public.set_job_updated_at();

CREATE OR REPLACE FUNCTION public.activate_my_job(p_job_id uuid, p_plan text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_job public.jobs%ROWTYPE;
  v_plan text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sign in is required.' USING ERRCODE = '42501';
  END IF;
  IF p_plan NOT IN ('credit', 'unlimited') THEN
    RAISE EXCEPTION 'Unknown hiring plan.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employer profile was not found.' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id AND employer_id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job was not found.' USING ERRCODE = 'P0002';
  END IF;
  IF v_job.status = 'active' THEN
    RAISE EXCEPTION 'This job is already active.' USING ERRCODE = '22023';
  END IF;
  IF v_profile.unlimited_until IS NOT NULL AND v_profile.unlimited_until >= CURRENT_DATE THEN
    v_plan := 'unlimited';
  ELSIF p_plan = 'credit' THEN
    IF v_profile.job_credits < 1 THEN
      RAISE EXCEPTION 'You have no job credits left. Payments are not set up yet.' USING ERRCODE = 'P0001';
    END IF;
    UPDATE public.profiles SET job_credits = job_credits - 1 WHERE id = v_user_id RETURNING * INTO v_profile;
    v_plan := 'credit';
  ELSE
    RAISE EXCEPTION 'The unlimited plan is not active on this account.' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.jobs SET status = 'active', plan = v_plan, activated_at = now(), updated_at = now()
  WHERE id = p_job_id RETURNING * INTO v_job;
  RETURN jsonb_build_object('job', to_jsonb(v_job), 'profile', to_jsonb(v_profile));
END;
$function$;
REVOKE ALL ON FUNCTION public.activate_my_job(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_my_job(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.unlock_candidate_contact(p_candidate_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_candidate public.candidates%ROWTYPE;
  v_unlocked boolean;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sign in is required.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employer profile was not found.' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO v_candidate FROM public.candidates WHERE id = p_candidate_id AND available_in_database = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Candidate was not found.' USING ERRCODE = 'P0002';
  END IF;
  SELECT EXISTS (SELECT 1 FROM public.candidate_unlocks WHERE employer_id = v_user_id AND candidate_id = p_candidate_id) INTO v_unlocked;
  IF NOT v_unlocked THEN
    IF v_profile.db_credits < 1 THEN
      RAISE EXCEPTION 'You have no candidate database credits left.' USING ERRCODE = 'P0001';
    END IF;
    INSERT INTO public.candidate_unlocks (employer_id, candidate_id) VALUES (v_user_id, p_candidate_id);
    UPDATE public.profiles SET db_credits = db_credits - 1 WHERE id = v_user_id RETURNING * INTO v_profile;
  END IF;
  RETURN jsonb_build_object(
    'candidate', jsonb_build_object('id', v_candidate.id, 'name', v_candidate.name, 'role', v_candidate.role,
      'city', v_candidate.city, 'area', v_candidate.area, 'experience', v_candidate.experience,
      'expected_salary', v_candidate.expected_salary, 'skills', v_candidate.skills, 'phone', v_candidate.phone, 'unlocked', true),
    'db_credits', v_profile.db_credits
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.unlock_candidate_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unlock_candidate_contact(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.search_candidate_directory(p_query text DEFAULT '')
RETURNS TABLE (id uuid, name text, role text, city text, area text, experience text, expected_salary text, skills jsonb, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT c.id, c.name, c.role, c.city, c.area, c.experience, c.expected_salary, c.skills, c.created_at
  FROM public.candidates c
  WHERE auth.uid() IS NOT NULL AND c.available_in_database = true
    AND (COALESCE(left(btrim(p_query), 120), '') = '' OR
      lower(concat_ws(' ', c.name, c.role, c.city, c.area, c.experience, c.expected_salary, c.skills::text))
      LIKE '%' || lower(left(btrim(p_query), 120)) || '%')
  ORDER BY c.name
  LIMIT 200;
$function$;
REVOKE ALL ON FUNCTION public.search_candidate_directory(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_candidate_directory(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_job_application(
  p_job_id uuid,
  p_name text,
  p_phone text,
  p_role text DEFAULT '',
  p_city text DEFAULT '',
  p_area text DEFAULT '',
  p_experience text DEFAULT '',
  p_skills text[] DEFAULT ARRAY[]::text[],
  p_consent boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_job_id uuid;
  v_candidate_id uuid;
  v_phone text;
  v_rows_inserted integer;
BEGIN
  IF p_consent IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Consent is required to submit an application.' USING ERRCODE = '22023';
  END IF;
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 200 THEN
    RAISE EXCEPTION 'Enter a valid full name.' USING ERRCODE = '22023';
  END IF;
  IF p_phone IS NULL OR p_phone !~ '^[0-9+() -]+$' THEN
    RAISE EXCEPTION 'Enter a valid mobile number.' USING ERRCODE = '22023';
  END IF;
  v_phone := regexp_replace(p_phone, '[^0-9]', '', 'g');
  IF length(v_phone) NOT BETWEEN 10 AND 13 THEN
    RAISE EXCEPTION 'Enter a valid mobile number.' USING ERRCODE = '22023';
  END IF;
  IF length(COALESCE(p_role, '')) > 200 OR length(COALESCE(p_city, '')) > 100 OR
     length(COALESCE(p_area, '')) > 100 OR length(COALESCE(p_experience, '')) > 50 OR
     COALESCE(array_length(p_skills, 1), 0) > 20 OR EXISTS (
       SELECT 1 FROM unnest(COALESCE(p_skills, ARRAY[]::text[])) AS skill WHERE length(skill) > 50
     ) THEN
    RAISE EXCEPTION 'Some application details are too long.' USING ERRCODE = '22023';
  END IF;
  SELECT j.id INTO v_job_id FROM public.jobs j WHERE j.id = p_job_id AND j.status = 'active';
  IF v_job_id IS NULL THEN
    RAISE EXCEPTION 'This job is not accepting applications.' USING ERRCODE = 'P0002';
  END IF;
  SELECT c.id INTO v_candidate_id FROM public.candidates c WHERE c.phone = v_phone ORDER BY c.created_at LIMIT 1;
  IF v_candidate_id IS NULL THEN
    INSERT INTO public.candidates (name, phone, role, city, area, experience, skills, available_in_database)
    VALUES (btrim(p_name), v_phone, btrim(COALESCE(p_role, '')), btrim(COALESCE(p_city, '')),
      btrim(COALESCE(p_area, '')), btrim(COALESCE(p_experience, '')), to_jsonb(COALESCE(p_skills, ARRAY[]::text[])), false)
    RETURNING id INTO v_candidate_id;
  END IF;
  INSERT INTO public.applications (job_id, candidate_id, consent_at, consent_version)
  VALUES (v_job_id, v_candidate_id, now(), 'job-application-v1')
  ON CONFLICT (job_id, candidate_id) DO NOTHING;
  GET DIAGNOSTICS v_rows_inserted = ROW_COUNT;
  RETURN jsonb_build_object('created', v_rows_inserted > 0,
    'message', CASE WHEN v_rows_inserted > 0 THEN 'Application submitted.' ELSE 'You already applied to this job.' END);
END;
$function$;
REVOKE ALL ON FUNCTION public.submit_job_application(uuid, text, text, text, text, text, text, text[], boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_job_application(uuid, text, text, text, text, text, text, text[], boolean) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_my_applications()
RETURNS TABLE (id uuid, job_id uuid, job_title text, candidate_name text, candidate_role text, candidate_phone text, status text, applied_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT a.id, j.id, j.title, c.name, c.role, c.phone, a.status, a.applied_at
  FROM public.applications a
  JOIN public.jobs j ON j.id = a.job_id
  JOIN public.candidates c ON c.id = a.candidate_id
  WHERE auth.uid() IS NOT NULL AND j.employer_id = auth.uid()
  ORDER BY a.applied_at DESC, a.id DESC;
$function$;
REVOKE ALL ON FUNCTION public.list_my_applications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_applications() TO authenticated;

CREATE OR REPLACE FUNCTION public.update_my_application_status(p_application_id uuid, p_status text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_updated uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in is required.' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('applied', 'shortlisted', 'interviewed', 'hired', 'rejected') THEN
    RAISE EXCEPTION 'Unknown application status.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.applications a SET status = p_status
  FROM public.jobs j
  WHERE a.id = p_application_id AND j.id = a.job_id AND j.employer_id = auth.uid()
  RETURNING a.id INTO v_updated;
  IF v_updated IS NULL THEN
    RAISE EXCEPTION 'Application was not found.' USING ERRCODE = 'P0002';
  END IF;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.update_my_application_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_application_status(uuid, text) TO authenticated;