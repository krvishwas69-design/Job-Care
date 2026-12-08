ALTER VIEW public.public_jobs SET (security_invoker = true);
ALTER VIEW public.public_candidates SET (security_invoker = true);
GRANT SELECT (id, title, category, job_type, location, min_salary, max_salary, openings, description, company, created_at, status) ON public.jobs TO anon;
CREATE POLICY jobs_read_active_anon ON public.jobs FOR SELECT TO anon USING (status = 'active');
REVOKE SELECT ON public.public_jobs FROM authenticated;

CREATE POLICY application_rate_limit_service_role_access ON public.application_rate_limit_windows
FOR ALL TO service_role USING (true) WITH CHECK (true);

ALTER POLICY profiles_read_self ON public.profiles
USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY profiles_read_admin ON public.profiles;

ALTER POLICY jobs_read_owner ON public.jobs
USING (employer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY jobs_read_admin ON public.jobs;
ALTER POLICY jobs_create_draft ON public.jobs
WITH CHECK ((employer_id = auth.uid() AND status = 'draft') OR public.has_role(auth.uid(), 'admin'));
DROP POLICY jobs_create_admin ON public.jobs;
ALTER POLICY jobs_edit_owner ON public.jobs
USING (employer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (employer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY jobs_edit_admin ON public.jobs;
ALTER POLICY jobs_remove_owner ON public.jobs
USING (employer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY jobs_remove_admin ON public.jobs;

ALTER POLICY candidates_read_directory_or_owned_applications ON public.candidates
USING (
  available_in_database = true OR public.has_role(auth.uid(), 'admin') OR EXISTS (
    SELECT 1 FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = candidates.id AND j.employer_id = auth.uid()
  )
);
DROP POLICY candidates_manage_admin ON public.candidates;
CREATE POLICY candidates_create_admin ON public.candidates FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY candidates_edit_admin ON public.candidates FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY candidates_remove_admin ON public.candidates FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

ALTER POLICY applications_read_owned_jobs ON public.applications
USING (
  public.has_role(auth.uid(), 'admin') OR EXISTS (
    SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.employer_id = auth.uid()
  )
);
ALTER POLICY applications_update_owned_jobs ON public.applications
USING (
  public.has_role(auth.uid(), 'admin') OR EXISTS (
    SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.employer_id = auth.uid()
  )
)
WITH CHECK (
  status IN ('applied', 'shortlisted', 'interviewed', 'hired', 'rejected') AND (
    public.has_role(auth.uid(), 'admin') OR EXISTS (
      SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.employer_id = auth.uid()
    )
  )
);
DROP POLICY applications_manage_admin ON public.applications;
CREATE POLICY applications_create_admin ON public.applications FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY applications_remove_admin ON public.applications FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

ALTER POLICY candidate_unlocks_read_self ON public.candidate_unlocks
USING (employer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY candidate_unlocks_manage_admin ON public.candidate_unlocks;
CREATE POLICY candidate_unlocks_create_admin ON public.candidate_unlocks FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY candidate_unlocks_remove_admin ON public.candidate_unlocks FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

ALTER POLICY payment_orders_read_self ON public.payment_orders
USING (employer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY payment_orders_read_admin ON public.payment_orders;

ALTER POLICY invoices_read_self ON public.invoices
USING (employer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
DROP POLICY invoices_manage_admin ON public.invoices;
CREATE POLICY invoices_create_admin ON public.invoices FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY invoices_edit_admin ON public.invoices FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY invoices_remove_admin ON public.invoices FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX candidate_unlocks_candidate_id_idx ON public.candidate_unlocks (candidate_id);
CREATE INDEX invoices_payment_order_id_idx ON public.invoices (payment_order_id);