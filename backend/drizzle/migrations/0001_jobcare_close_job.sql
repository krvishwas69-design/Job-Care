CREATE OR REPLACE FUNCTION public.close_my_job(p_job_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_closed uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in is required.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.jobs
  SET status = 'closed', updated_at = now()
  WHERE id = p_job_id AND employer_id = auth.uid() AND status = 'active'
  RETURNING id INTO v_closed;
  IF v_closed IS NULL THEN
    RAISE EXCEPTION 'An active job owned by your account was not found.' USING ERRCODE = 'P0002';
  END IF;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.close_my_job(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_my_job(uuid) TO authenticated;