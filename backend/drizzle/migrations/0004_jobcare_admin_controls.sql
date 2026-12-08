UPDATE public.profiles AS p
SET email = COALESCE(u.email, '')
FROM auth.users AS u
WHERE p.id = u.id AND p.email = '';

CREATE OR REPLACE FUNCTION public.admin_set_job_status(p_job_id uuid, p_status text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('draft', 'active', 'closed') THEN
    RAISE EXCEPTION 'Unknown job status.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.jobs
  SET status = p_status,
      plan = CASE WHEN p_status = 'active' THEN COALESCE(NULLIF(plan, ''), 'admin') ELSE plan END,
      activated_at = CASE WHEN p_status = 'active' THEN COALESCE(activated_at, now()) ELSE activated_at END,
      updated_at = now()
  WHERE id = p_job_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job was not found.' USING ERRCODE = 'P0002';
  END IF;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_set_job_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_job_status(uuid, text) TO authenticated;