CREATE TABLE public.application_rate_limit_windows (
  client_hash text PRIMARY KEY CHECK (client_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 0)
);
GRANT ALL ON public.application_rate_limit_windows TO service_role;
ALTER TABLE public.application_rate_limit_windows ENABLE ROW LEVEL SECURITY;
CREATE INDEX application_rate_limit_window_idx ON public.application_rate_limit_windows (window_started_at);

REVOKE ALL ON FUNCTION public.submit_job_application(uuid, text, text, text, text, text, text, text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_job_application(uuid, text, text, text, text, text, text, text[], boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.submit_public_job_application(
  p_client_hash text,
  p_max_requests integer,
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
  v_window timestamptz := date_trunc('hour', now());
  v_request_count integer;
  v_result jsonb;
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
  v_result := public.submit_job_application(
    p_job_id, p_name, p_phone, p_role, p_city, p_area, p_experience, p_skills, p_consent
  );
  RETURN v_result;
END;
$function$;
REVOKE ALL ON FUNCTION public.submit_public_job_application(text, integer, uuid, text, text, text, text, text, text, text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_public_job_application(text, integer, uuid, text, text, text, text, text, text, text[], boolean) TO service_role;