COMMENT ON FUNCTION public.admin_update_employer_credits(uuid, integer, integer, integer, date) IS 'DEPRECATED: use admin_update_employer_credits_with_expiry so an expiry can also be cleared.';

CREATE OR REPLACE FUNCTION public.admin_update_employer_credits_with_expiry(
  p_user_id uuid,
  p_job_credits integer,
  p_db_credits integer,
  p_active_slots integer,
  p_unlimited_until text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_unlimited_until date;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;
  IF p_job_credits < 0 OR p_db_credits < 0 OR p_active_slots < 0 THEN
    RAISE EXCEPTION 'Credit balances and slots cannot be negative.' USING ERRCODE = '22023';
  END IF;
  v_unlimited_until := NULLIF(p_unlimited_until, '')::date;
  UPDATE public.profiles
  SET job_credits = p_job_credits, db_credits = p_db_credits,
      active_slots = p_active_slots, unlimited_until = v_unlimited_until, updated_at = now()
  WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Employer account was not found.' USING ERRCODE = 'P0002';
  END IF;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.admin_update_employer_credits_with_expiry(uuid, integer, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_employer_credits_with_expiry(uuid, integer, integer, integer, text) TO authenticated;