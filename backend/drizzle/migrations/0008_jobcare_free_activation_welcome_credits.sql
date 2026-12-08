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
  ELSE
    v_plan := 'free';
  END IF;
  UPDATE public.jobs
  SET status = 'active', plan = v_plan, activated_at = now(), updated_at = now()
  WHERE id = p_job_id
  RETURNING * INTO v_job;
  RETURN jsonb_build_object('job', to_jsonb(v_job), 'profile', to_jsonb(v_profile));
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, company, phone, job_credits)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), ''),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'company'), ''), ''),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data ->> 'phone'), ''), ''),
    100
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;