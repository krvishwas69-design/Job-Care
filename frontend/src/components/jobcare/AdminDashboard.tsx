import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, BriefcaseBusiness, Database, FileText, Plus, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";

import { APPLICATION_STATUSES } from "@/lib/jobcare-constants";
import { hasAdminRole } from "@/lib/jobcare-admin";
import { formatDate, formatInr, getErrorMessage } from "@/lib/jobcare-data";
import { supabase } from "@/integrations/supabase/client";
import type { Database as AppDatabase } from "@/integrations/supabase/types";

type AdminSection = "employers" | "jobs" | "candidates" | "applications" | "billing";
type AdminEmployer = Pick<
  AppDatabase["public"]["Tables"]["profiles"]["Row"],
  "id" | "email" | "full_name" | "company" | "phone" | "job_credits" | "db_credits" | "active_slots" | "unlimited_until"
>;
type AdminJob = Pick<
  AppDatabase["public"]["Tables"]["jobs"]["Row"],
  "id" | "employer_id" | "title" | "category" | "job_type" | "location" | "status" | "company" | "created_at"
>;
type AdminCandidate = AppDatabase["public"]["Functions"]["list_admin_candidates"]["Returns"][number];
type AdminApplication = AppDatabase["public"]["Functions"]["list_admin_applications"]["Returns"][number];
type PendingRemoval = { kind: "job" | "candidate"; id: string; label: string } | null;

const sections: { id: AdminSection; label: string; icon: typeof Users }[] = [
  { id: "employers", label: "Employers", icon: Users },
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "candidates", label: "Candidates", icon: Database },
  { id: "applications", label: "Applications", icon: ShieldCheck },
  { id: "billing", label: "Billing", icon: FileText },
];

export function AdminDashboard() {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<AdminSection>("employers");
  const [creditTarget, setCreditTarget] = useState<AdminEmployer | null>(null);
  const [candidateDialogOpen, setCandidateDialogOpen] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval>(null);

  const employersQuery = useQuery({
    queryKey: ["jobcare-admin", "employers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, email, full_name, company, phone, job_credits, db_credits, active_slots, unlimited_until")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as AdminEmployer[];
    },
  });
  const jobsQuery = useQuery({
    queryKey: ["jobcare-admin", "jobs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select("id, employer_id, title, category, job_type, location, status, company, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as AdminJob[];
    },
  });
  const candidatesQuery = useQuery({
    queryKey: ["jobcare-admin", "candidates"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_admin_candidates");
      if (error) throw error;
      return data;
    },
  });
  const applicationsQuery = useQuery({
    queryKey: ["jobcare-admin", "applications"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_admin_applications");
      if (error) throw error;
      return data;
    },
  });
  const rolesQuery = useQuery({
    queryKey: ["jobcare-admin", "roles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("user_id, role");
      if (error) throw error;
      return data;
    },
  });
  const invoicesQuery = useQuery({
    queryKey: ["jobcare-admin", "invoices"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select("id, employer_id, number, plan, amount, status, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const paymentOrdersQuery = useQuery({
    queryKey: ["jobcare-admin", "payment-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_orders")
        .select("id, employer_id, order_id, plan, amount_paise, status, payment_id, created_at, paid_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const employers = employersQuery.data ?? [];
  const jobs = jobsQuery.data ?? [];
  const candidates = candidatesQuery.data ?? [];
  const applications = applicationsQuery.data ?? [];
  const roles = rolesQuery.data ?? [];
  const adminIds = useMemo(() => new Set(roles.filter((entry) => hasAdminRole([entry.role])).map((entry) => entry.user_id)), [roles]);
  const profileLabels = useMemo(() => new Map(employers.map((employer) => [employer.id, employer.company || employer.email || employer.full_name || "Employer"])), [employers]);

  async function refreshAdminData() {
    await queryClient.invalidateQueries({ queryKey: ["jobcare-admin"] });
  }

  async function setAdminRole(employer: AdminEmployer) {
    const { error } = await supabase.rpc("admin_set_user_role", {
      p_user_id: employer.id,
      p_role: "admin",
      p_granted: !adminIds.has(employer.id),
    });
    if (error) toast.error(getErrorMessage(error));
    else {
      await refreshAdminData();
      toast.success(adminIds.has(employer.id) ? "Administrator access removed." : "Administrator access granted.");
    }
  }

  async function removeRecord() {
    if (!pendingRemoval) return;
    const result = pendingRemoval.kind === "job"
      ? await supabase.from("jobs").delete().eq("id", pendingRemoval.id)
      : await supabase.from("candidates").delete().eq("id", pendingRemoval.id);
    if (result.error) toast.error(getErrorMessage(result.error));
    else {
      await refreshAdminData();
      toast.success(`${pendingRemoval.kind === "job" ? "Job" : "Candidate"} removed.`);
    }
    setPendingRemoval(null);
  }

  async function updateJobStatus(job: AdminJob, status: string) {
    const { error } = await supabase.rpc("admin_set_job_status", {
      p_job_id: job.id,
      p_status: status,
    });
    if (error) toast.error(getErrorMessage(error));
    else {
      await refreshAdminData();
      toast.success("Job status updated.");
    }
  }

  async function updateApplicationStatus(application: AdminApplication, status: string) {
    const { error } = await supabase
      .from("applications")
      .update({ status })
      .eq("id", application.id);
    if (error) toast.error(getErrorMessage(error));
    else {
      await refreshAdminData();
      toast.success("Application status updated.");
    }
  }

  async function setCandidateAvailability(candidate: AdminCandidate, available: boolean) {
    const { error } = await supabase
      .from("candidates")
      .update({ available_in_database: available })
      .eq("id", candidate.id);
    if (error) toast.error(getErrorMessage(error));
    else {
      await refreshAdminData();
      toast.success(available ? "Candidate added to the searchable database." : "Candidate removed from search.");
    }
  }

  return (
    <main className="jc-admin-page">
      <header className="jc-admin-header">
        <div>
          <p className="jc-kicker">JOB CARE · OPERATIONS</p>
          <h1>Administration</h1>
        </div>
        <Button asChild variant="outline"><Link to="/"><ArrowLeft aria-hidden="true" />Employer workspace</Link></Button>
      </header>

      <div className="jc-admin-metrics">
        <AdminMetric icon={<Users aria-hidden="true" />} label="Employer accounts" value={employers.length} />
        <AdminMetric icon={<BriefcaseBusiness aria-hidden="true" />} label="Job postings" value={jobs.length} />
        <AdminMetric icon={<Database aria-hidden="true" />} label="Candidates" value={candidates.length} />
        <AdminMetric icon={<ShieldCheck aria-hidden="true" />} label="Applications" value={applications.length} />
      </div>

      <div className="jc-admin-tabs" role="tablist" aria-label="Administration sections">
        {sections.map(({ id, label, icon: Icon }) => (
          <Button key={id} type="button" role="tab" aria-selected={section === id} variant={section === id ? "secondary" : "ghost"} onClick={() => setSection(id)}>
            <Icon aria-hidden="true" />{label}
          </Button>
        ))}
      </div>

      {section === "employers" ? (
        <Card className="jc-admin-table rounded-md shadow-none">
          <div className="jc-admin-section-title"><div><h2>Employer accounts</h2><p>Manage hiring credits and staff access.</p></div></div>
          <Table>
            <TableHeader><TableRow><TableHead>Employer</TableHead><TableHead>Company</TableHead><TableHead>Job credits</TableHead><TableHead>Database credits</TableHead><TableHead>Staff access</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {employers.map((employer) => (
                <TableRow key={employer.id}>
                  <TableCell><strong>{employer.full_name || "Recruiter"}</strong><small className="jc-table-subtext">{employer.email || employer.phone}</small></TableCell>
                  <TableCell>{employer.company || "—"}</TableCell>
                  <TableCell>{employer.job_credits}</TableCell>
                  <TableCell>{employer.db_credits}</TableCell>
                  <TableCell>{adminIds.has(employer.id) ? <Badge className="jc-admin-badge">Admin</Badge> : <span className="jc-admin-muted">Employer</span>}</TableCell>
                  <TableCell><div className="jc-admin-row-actions"><Button type="button" variant="outline" size="sm" onClick={() => setCreditTarget(employer)}>Credits</Button><Button type="button" variant="ghost" size="sm" onClick={() => void setAdminRole(employer)}>{adminIds.has(employer.id) ? "Remove admin" : "Make admin"}</Button></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!employers.length ? <AdminEmpty label="No employer accounts have been imported." /> : null}
        </Card>
      ) : null}

      {section === "jobs" ? (
        <Card className="jc-admin-table rounded-md shadow-none">
          <div className="jc-admin-section-title"><div><h2>Job postings</h2><p>Manage jobs across employer accounts.</p></div></div>
          <Table>
            <TableHeader><TableRow><TableHead>Role</TableHead><TableHead>Employer</TableHead><TableHead>Location</TableHead><TableHead>Status</TableHead><TableHead>Posted</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {jobs.map((job) => (
                <TableRow key={job.id}>
                  <TableCell><strong>{job.title}</strong><small className="jc-table-subtext">{job.category} · {job.job_type}</small></TableCell>
                  <TableCell>{job.company || profileLabels.get(job.employer_id) || "Employer"}</TableCell>
                  <TableCell>{job.location}</TableCell>
                  <TableCell><Badge className={`jc-status-badge jc-status-badge--${job.status}`}>{job.status}</Badge></TableCell>
                  <TableCell>{formatDate(job.created_at)}</TableCell>
                  <TableCell><div className="jc-admin-row-actions"><Select value={job.status} onValueChange={(value) => void updateJobStatus(job, value)}><SelectTrigger className="jc-status-select" aria-label={`Status for ${job.title}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="closed">Closed</SelectItem></SelectContent></Select><Button type="button" variant="ghost" size="sm" className="jc-danger-text" onClick={() => setPendingRemoval({ kind: "job", id: job.id, label: job.title })}>Delete</Button></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!jobs.length ? <AdminEmpty label="No job postings have been imported." /> : null}
        </Card>
      ) : null}

      {section === "candidates" ? (
        <Card className="jc-admin-table rounded-md shadow-none">
          <div className="jc-admin-section-title"><div><h2>Candidate profiles</h2><p>Manage searchable candidates and their contact details.</p></div><Button type="button" onClick={() => setCandidateDialogOpen(true)}><Plus aria-hidden="true" />Add candidate</Button></div>
          <Table>
            <TableHeader><TableRow><TableHead>Candidate</TableHead><TableHead>Phone</TableHead><TableHead>Location</TableHead><TableHead>Searchable</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
            <TableBody>
              {candidates.map((candidate) => (
                <TableRow key={candidate.id}>
                  <TableCell><strong>{candidate.name}</strong><small className="jc-table-subtext">{candidate.role || "Candidate"}</small></TableCell>
                  <TableCell>{candidate.phone}</TableCell>
                  <TableCell>{[candidate.area, candidate.city].filter(Boolean).join(", ") || "—"}</TableCell>
                  <TableCell>{candidate.available_in_database ? <Badge className="jc-invoice-status">Yes</Badge> : <span className="jc-admin-muted">No</span>}</TableCell>
                  <TableCell><div className="jc-admin-row-actions"><Button type="button" variant="outline" size="sm" onClick={() => void setCandidateAvailability(candidate, !candidate.available_in_database)}>{candidate.available_in_database ? "Hide" : "Show"}</Button><Button type="button" variant="ghost" size="sm" className="jc-danger-text" onClick={() => setPendingRemoval({ kind: "candidate", id: candidate.id, label: candidate.name })}>Delete</Button></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!candidates.length ? <AdminEmpty label="No candidate profiles have been imported." /> : null}
        </Card>
      ) : null}

      {section === "applications" ? (
        <Card className="jc-admin-table rounded-md shadow-none">
          <div className="jc-admin-section-title"><div><h2>Applications</h2><p>View all applicant details and hiring stages.</p></div></div>
          <Table>
            <TableHeader><TableRow><TableHead>Candidate</TableHead><TableHead>Phone</TableHead><TableHead>Job</TableHead><TableHead>Consent</TableHead><TableHead>Applied</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {applications.map((application) => (
                <TableRow key={application.id}>
                  <TableCell><strong>{application.candidate_name}</strong><small className="jc-table-subtext">{application.candidate_role || "Candidate"}</small></TableCell>
                  <TableCell>{application.candidate_phone}</TableCell>
                  <TableCell>{application.job_title}</TableCell>
                  <TableCell>{application.consent_at ? "Recorded" : "Legacy record"}</TableCell>
                  <TableCell>{formatDate(application.applied_at)}</TableCell>
                  <TableCell><Select value={application.status} onValueChange={(value) => void updateApplicationStatus(application, value)}><SelectTrigger className="jc-status-select" aria-label={`Status for ${application.candidate_name}`}><SelectValue /></SelectTrigger><SelectContent>{APPLICATION_STATUSES.map((status) => <SelectItem key={status} value={status}>{status[0]?.toUpperCase()}{status.slice(1)}</SelectItem>)}</SelectContent></Select></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!applications.length ? <AdminEmpty label="No applications have been imported." /> : null}
        </Card>
      ) : null}

      {section === "billing" ? (
        <div className="jc-admin-billing-grid">
          <Card className="jc-admin-table rounded-md shadow-none">
            <div className="jc-admin-section-title"><div><h2>Invoices</h2><p>Receipts across employer accounts.</p></div></div>
            <Table><TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Employer</TableHead><TableHead>Plan</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{(invoicesQuery.data ?? []).map((invoice) => <TableRow key={invoice.id}><TableCell>{invoice.number || "—"}</TableCell><TableCell>{profileLabels.get(invoice.employer_id) || "Employer"}</TableCell><TableCell>{invoice.plan}</TableCell><TableCell>{formatInr(invoice.amount)}</TableCell><TableCell>{invoice.status}</TableCell></TableRow>)}</TableBody></Table>
            {!(invoicesQuery.data ?? []).length ? <AdminEmpty label="No invoices have been imported." /> : null}
          </Card>
          <Card className="jc-admin-table rounded-md shadow-none">
            <div className="jc-admin-section-title"><div><h2>Payment orders</h2><p>Provider order history.</p></div></div>
            <Table><TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Employer</TableHead><TableHead>Plan</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>{(paymentOrdersQuery.data ?? []).map((order) => <TableRow key={order.id}><TableCell>{order.order_id}</TableCell><TableCell>{profileLabels.get(order.employer_id) || "Employer"}</TableCell><TableCell>{order.plan}</TableCell><TableCell>{formatInr(Math.round(order.amount_paise / 100))}</TableCell><TableCell>{order.status}</TableCell></TableRow>)}</TableBody></Table>
            {!(paymentOrdersQuery.data ?? []).length ? <AdminEmpty label="No payment orders have been imported." /> : null}
          </Card>
        </div>
      ) : null}

      <CreditsDialog employer={creditTarget} onClose={() => setCreditTarget(null)} onSaved={refreshAdminData} />
      <CandidateDialog open={candidateDialogOpen} onOpenChange={setCandidateDialogOpen} onSaved={refreshAdminData} />
      <AlertDialog open={Boolean(pendingRemoval)} onOpenChange={(open) => { if (!open) setPendingRemoval(null); }}>
        <AlertDialogContent className="jc-dialog">
          <AlertDialogHeader><AlertDialogTitle>Remove this {pendingRemoval?.kind ?? "record"}?</AlertDialogTitle><AlertDialogDescription>{pendingRemoval?.label ?? "This record"} will be removed permanently.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="jc-dialog-footer"><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="jc-danger-action" onClick={(event) => { event.preventDefault(); void removeRecord(); }}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function AdminMetric({ icon, label, value }: { icon: ReactNode; label: string; value: number }) {
  return <Card className="jc-admin-metric rounded-md shadow-none"><span className="jc-metric-icon">{icon}</span><p>{label}</p><strong>{value}</strong></Card>;
}

function AdminEmpty({ label }: { label: string }) {
  return <p className="jc-admin-empty">{label}</p>;
}

function CreditsDialog({ employer, onClose, onSaved }: { employer: AdminEmployer | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [jobCredits, setJobCredits] = useState("0");
  const [dbCredits, setDbCredits] = useState("0");
  const [activeSlots, setActiveSlots] = useState("1");
  const [unlimitedUntil, setUnlimitedUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!employer) return;
    setJobCredits(String(employer.job_credits));
    setDbCredits(String(employer.db_credits));
    setActiveSlots(String(employer.active_slots));
    setUnlimitedUntil(employer.unlimited_until ?? "");
    setError("");
  }, [employer]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!employer) return;
    setBusy(true);
    const { error: saveError } = await supabase.rpc("admin_update_employer_credits_with_expiry", {
      p_user_id: employer.id,
      p_job_credits: Number(jobCredits),
      p_db_credits: Number(dbCredits),
      p_active_slots: Number(activeSlots),
      p_unlimited_until: unlimitedUntil,
    });
    if (saveError) setError(getErrorMessage(saveError));
    else {
      await onSaved();
      toast.success("Employer credits updated.");
      onClose();
    }
    setBusy(false);
  }

  return (
    <Dialog open={Boolean(employer)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="jc-dialog">
        <DialogHeader><DialogTitle>Employer credits</DialogTitle><DialogDescription>{employer?.full_name || employer?.email || "Employer account"}</DialogDescription></DialogHeader>
        <form className="jc-form" onSubmit={save}>
          <div className="jc-form-grid">
            <div className="jc-field"><Label htmlFor="admin-job-credits">Job credits</Label><Input id="admin-job-credits" type="number" min={0} value={jobCredits} onChange={(event) => setJobCredits(event.target.value)} required /></div>
            <div className="jc-field"><Label htmlFor="admin-db-credits">Database credits</Label><Input id="admin-db-credits" type="number" min={0} value={dbCredits} onChange={(event) => setDbCredits(event.target.value)} required /></div>
            <div className="jc-field"><Label htmlFor="admin-active-slots">Active job slots</Label><Input id="admin-active-slots" type="number" min={0} value={activeSlots} onChange={(event) => setActiveSlots(event.target.value)} required /></div>
            <div className="jc-field"><Label htmlFor="admin-unlimited-until">Unlimited plan expiry</Label><Input id="admin-unlimited-until" type="date" value={unlimitedUntil} onChange={(event) => setUnlimitedUntil(event.target.value)} /></div>
          </div>
          {error ? <p className="jc-form-error" role="alert">{error}</p> : null}
          <DialogFooter className="jc-dialog-footer"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save account"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CandidateDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; onSaved: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [availableInDatabase, setAvailableInDatabase] = useState(true);

  async function createCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true);
    setError("");
    const skills = String(values.get("skills") ?? "").split(",").map((skill) => skill.trim()).filter(Boolean).slice(0, 20);
    const available = values.get("available") === "true";
    const { error: createError } = await supabase.from("candidates").insert({
      name: String(values.get("name") ?? "").trim(),
      role: String(values.get("role") ?? "").trim(),
      city: String(values.get("city") ?? "").trim(),
      area: String(values.get("area") ?? "").trim(),
      experience: String(values.get("experience") ?? "").trim(),
      expected_salary: String(values.get("expected_salary") ?? "").trim(),
      skills,
      phone: String(values.get("phone") ?? "").trim(),
      available_in_database: available,
    });
    if (createError) setError(getErrorMessage(createError));
    else {
      await onSaved();
      toast.success("Candidate profile added.");
      form.reset();
      setAvailableInDatabase(true);
      onOpenChange(false);
    }
    setBusy(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="jc-dialog sm:max-w-2xl">
        <DialogHeader><DialogTitle>Add candidate profile</DialogTitle><DialogDescription>Add a directory profile for employers to find.</DialogDescription></DialogHeader>
        <form className="jc-form" onSubmit={createCandidate}>
          <div className="jc-form-grid">
            <div className="jc-field"><Label htmlFor="candidate-admin-name">Full name</Label><Input id="candidate-admin-name" name="name" required maxLength={200} /></div>
            <div className="jc-field"><Label htmlFor="candidate-admin-phone">Phone number</Label><Input id="candidate-admin-phone" name="phone" required maxLength={20} /></div>
            <div className="jc-field"><Label htmlFor="candidate-admin-role">Current role</Label><Input id="candidate-admin-role" name="role" maxLength={200} /></div>
            <div className="jc-field"><Label htmlFor="candidate-admin-city">City</Label><Input id="candidate-admin-city" name="city" maxLength={100} /></div>
            <div className="jc-field"><Label htmlFor="candidate-admin-area">Area</Label><Input id="candidate-admin-area" name="area" maxLength={100} /></div>
            <div className="jc-field"><Label htmlFor="candidate-admin-experience">Experience</Label><Input id="candidate-admin-experience" name="experience" maxLength={50} /></div>
            <div className="jc-field"><Label htmlFor="candidate-admin-salary">Expected salary</Label><Input id="candidate-admin-salary" name="expected_salary" maxLength={50} /></div>
          </div>
          <div className="jc-field"><Label htmlFor="candidate-admin-skills">Skills (comma separated)</Label><Textarea id="candidate-admin-skills" name="skills" rows={3} maxLength={500} /></div>
          <div className="jc-admin-toggle"><Checkbox id="candidate-admin-searchable" checked={availableInDatabase} onCheckedChange={(checked) => setAvailableInDatabase(checked === true)} /><input type="hidden" name="available" value={availableInDatabase ? "true" : "false"} /><Label htmlFor="candidate-admin-searchable">Add to employer candidate search</Label></div>
          {error ? <p className="jc-form-error" role="alert">{error}</p> : null}
          <DialogFooter className="jc-dialog-footer"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Add candidate"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}