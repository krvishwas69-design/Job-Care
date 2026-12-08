CREATE OR REPLACE FUNCTION public.check_public_job_application_limit(p_client_hash text, p_max_requests integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_window timestamptz := date_trunc('hour', now());
  v_request_count integer;
BEGIN
  IF p_client_hash IS NULL OR p_client_hash !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'Application request could not be verified.' USING ERRCODE = '22023';
  END IF;
  IF p_max_requests < 1 OR p_max_requests > 100 THEN
    RAISE EXCEPTION 'Application request limit is invalid.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.application_rate_limit_windows AS current_window (client_hash, window_started_at, request_count)
  VALUES (p_client_hash, v_window, 1)
  ON CONFLICT (client_hash) DO UPDATE
  SET window_started_at = EXCLUDED.window_started_at,
      request_count = CASE
        WHEN current_window.window_started_at = v_window THEN current_window.request_count + 1
        ELSE 1
      END
  RETURNING request_count INTO v_request_count;
  DELETE FROM public.application_rate_limit_windows
  WHERE window_started_at < now() - interval '2 hours';
  IF v_request_count > p_max_requests THEN
    RAISE EXCEPTION 'Application rate limit exceeded.' USING ERRCODE = 'P0001';
  END IF;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.check_public_job_application_limit(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_public_job_application_limit(text, integer) TO service_role;
COMMENT ON FUNCTION public.submit_public_job_application(text, integer, uuid, text, text, text, text, text, text, text[], boolean) IS 'DEPRECATED: application routes must call check_public_job_application_limit and submit_job_application separately so failed attempts remain counted.';