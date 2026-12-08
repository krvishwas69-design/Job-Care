import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowDownToLine,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Database,
  FileText,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ActivationDialog, JobEditorDialog, ProfileDialog } from "@/components/jobcare/JobCareDialogs";
import { APPLICATION_STATUSES, JOB_CARE_NAME, JOB_CARE_TERMS } from "@/lib/jobcare-constants";
import {
  applicationCountsQueryOptions,
  applicationsQueryOptions,
  candidateQueryOptions,
  formatDate,
  formatInr,
  getErrorMessage,
  invoicesQueryOptions,
  jobsQueryOptions,
  profileQueryOptions,
  unlocksQueryOptions,
  type ApplicationRow,
  type CandidateRow,
  type JobRow,
  type ProfileRow,
} from "@/lib/jobcare-data";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

type DashboardView = "jobs" | "applicants" | "database" | "reports" | "credits" | "billing";

const navigation: { id: DashboardView; label: string; icon: typeof BriefcaseBusiness }[] = [
  { id: "jobs", label: "Jobs", icon: BriefcaseBusiness },
  { id: "applicants", label: "Applicants", icon: Users },
  { id: "database", label: "Candidate database", icon: Database },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "credits", label: "Credits & plans", icon: CreditCard },
  { id: "billing", label: "Billing", icon: FileText },
];

const viewTitles: Record<DashboardView, string> = {
  jobs: "All jobs",
  applicants: "Applicants",
  database: "Candidate database",
  reports: "Hiring reports",
  credits: "Credits & plans",
  billing: "Billing & invoices",
};

const statusLabels: Record<string, string> = {
  draft: "Draft",
  active: "Active",
  closed: "Closed",
};

function salaryText(job: Pick<JobRow, "min_salary" | "max_salary">): string {
  if (!job.min_salary && !job.max_salary) return "Pay not listed";
  if (job.min_salary && job.max_salary) {
    return `${formatInr(job.min_salary)}–${formatInr(job.max_salary)} / month`;
  }
  return `${formatInr(job.min_salary || job.max_salary)} / month`;
}

function skillList(skills: Json): string[] {
  if (!Array.isArray(skills)) return [];
  return skills.filter((skill): skill is string => typeof skill === "string");
}

function unlockedPhone(payload: Json): string | undefined {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return undefined;
  const candidate = payload["candidate"];
  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) return undefined;
  return typeof candidate["phone"] === "string" ? candidate["phone"] : undefined;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char] ?? char;
  });
}

export function DashboardPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: profile } = useSuspenseQuery(profileQueryOptions());
  const { data: isAdmin = false } = useQuery({
    queryKey: ["jobcare", "admin-role", profile.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", {
        _user_id: profile.id,
        _role: "admin",
      });
      if (error) throw error;
      return data;
    },
  });
  const { data: jobs } = useSuspenseQuery(jobsQueryOptions());
  const { data: applicationCounts = {} } = useQuery(applicationCountsQueryOptions());
  const [view, setView] = useState<DashboardView>("jobs");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [jobDialogOpen, setJobDialogOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobRow | null>(null);
  const [activationJob, setActivationJob] = useState<JobRow | null>(null);
  const [deleteJob, setDeleteJob] = useState<JobRow | null>(null);
  const [bannerVisible, setBannerVisible] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [jobSearch, setJobSearch] = useState("");

  const filteredJobs = useMemo(() => {
    const query = jobSearch.trim().toLowerCase();
    return jobs.filter((job) =>
      !query || `${job.title} ${job.location} ${job.category}`.toLowerCase().includes(query),
    );
  }, [jobs, jobSearch]);

  function openNewJob() {
    setEditingJob(null);
    setJobDialogOpen(true);
  }

  function openEditJob(job: JobRow) {
    setEditingJob(job);
    setJobDialogOpen(true);
  }

  async function duplicateJob(job: JobRow) {
    const { error } = await supabase.from("jobs").insert({
      employer_id: profile.id,
      title: `${job.title} (Copy)`.slice(0, 300),
      category: job.category,
      job_type: job.job_type,
      location: job.location,
      min_salary: job.min_salary,
      max_salary: job.max_salary,
      openings: job.openings,
      description: job.description,
    });
    if (error) toast.error(getErrorMessage(error));
    else {
      await queryClient.invalidateQueries({ queryKey: ["jobcare", "jobs"] });
      toast.success("Job duplicated as a draft.");
    }
  }

  async function closeJob(job: JobRow) {
    const { error } = await supabase.rpc("close_my_job", { p_job_id: job.id });
    if (error) toast.error(getErrorMessage(error));
    else {
      await queryClient.invalidateQueries({ queryKey: ["jobcare", "jobs"] });
      toast.success("Job closed. Candidates can no longer see it.");
    }
  }

  async function confirmDelete() {
    if (!deleteJob) return;
    const { error } = await supabase.from("jobs").delete().eq("id", deleteJob.id);
    if (error) toast.error(getErrorMessage(error));
    else {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["jobcare", "jobs"] }),
        queryClient.invalidateQueries({ queryKey: ["jobcare", "applications"] }),
      ]);
      toast.success("Job deleted.");
    }
    setDeleteJob(null);
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error(getErrorMessage(error));
      return;
    }
    await queryClient.clear();
    await navigate({ to: "/auth" });
  }

  const initial = profile.full_name.trim().slice(0, 1).toUpperCase() || "R";
  const activeJobs = jobs.filter((job) => job.status === "active").length;

  return (
    <div className="jc-app-shell">
      <header className="jc-topbar">
        <div className="jc-topbar-left">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="jc-menu-button"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X /> : <Menu />}
          </Button>
          <a className="jc-brand jc-brand--compact" href="/" aria-label={`${JOB_CARE_NAME} employer workspace`}>
            <span className="jc-brand-mark"><BriefcaseBusiness aria-hidden="true" /></span>
            <span>Job<span className="jc-brand-accent">Care</span></span>
          </a>
          <a className="jc-portal-link" href="/jobs">
            <span>Job seeker portal</span><ArrowUpRight aria-hidden="true" />
          </a>
        </div>
        <div className="jc-topbar-right">
          <Button type="button" variant="outline" className="jc-credit-pill" onClick={() => setView("credits")}>
            <CreditCard aria-hidden="true" />
            <span>{profile.job_credits} job credits</span>
          </Button>
          <Button type="button" variant="ghost" className="jc-profile-trigger" onClick={() => setProfileOpen(true)} aria-label="Edit recruiter profile">
            <Avatar className="jc-avatar"><AvatarFallback>{initial}</AvatarFallback></Avatar>
            <span className="jc-profile-trigger-name">{profile.full_name || "Recruiter"}</span>
            <ChevronDown aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="jc-workspace">
        <aside className={`jc-sidebar${sidebarOpen ? " is-open" : ""}`} aria-label="Employer navigation">
          <div>
            <Button type="button" variant="ghost" className="jc-sidebar-profile" onClick={() => setProfileOpen(true)}>
              <Avatar className="jc-avatar jc-avatar--large"><AvatarFallback>{initial}</AvatarFallback></Avatar>
              <span>
                <strong>{profile.full_name || "Recruiter"}</strong>
                <small>{profile.company || "Employer account"}</small>
              </span>
            </Button>
            <nav className="jc-nav">
              {navigation.map(({ id, label, icon: Icon }) => (
                <Button
                  key={id}
                  type="button"
                  variant="ghost"
                  className={`jc-nav-item${view === id ? " is-active" : ""}`}
                  aria-current={view === id ? "page" : undefined}
                  onClick={() => { setView(id); setSidebarOpen(false); }}
                >
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                  {id === "applicants" ? <span className="jc-nav-count">{Object.values(applicationCounts).reduce((sum, count) => sum + count, 0)}</span> : null}
                </Button>
              ))}
            </nav>
          </div>
          <div className="jc-sidebar-footer">
            <Button type="button" variant="ghost" className="jc-nav-item" onClick={() => setChatOpen(true)}>
              <CircleHelp aria-hidden="true" /><span>Help & support</span>
            </Button>
            {isAdmin ? (
              <Button type="button" variant="ghost" className="jc-nav-item" onClick={() => { setSidebarOpen(false); void navigate({ to: "/admin" }); }}>
                <ShieldCheck aria-hidden="true" /><span>Administration</span>
              </Button>
            ) : null}
            <Button type="button" variant="ghost" className="jc-nav-item" onClick={() => toast.info("Sales contact is not configured yet.")}>
              <MessageCircle aria-hidden="true" /><span>Contact sales</span>
            </Button>
            <Button type="button" variant="ghost" className="jc-signout-button" onClick={signOut}>
              <LogOut aria-hidden="true" /><span>Sign out</span>
            </Button>
            <Button type="button" className="jc-plan-button" onClick={() => setView("credits")}>
              <span className="jc-plan-coin">₹</span><span>View hiring plans</span>
            </Button>
          </div>
        </aside>

        {sidebarOpen ? <Button type="button" variant="ghost" aria-label="Close navigation" className="jc-sidebar-scrim" onClick={() => setSidebarOpen(false)} /> : null}

        <main className="jc-main">
          <div className="jc-page-heading">
            <div>
              <p className="jc-kicker">EMPLOYER WORKSPACE</p>
              <h1>{viewTitles[view]}</h1>
              {view === "jobs" ? <p className="jc-heading-subtitle">Your openings and hiring activity, all in one place.</p> : null}
            </div>
            {view === "jobs" ? (
              <Button type="button" onClick={openNewJob}>
                <Plus aria-hidden="true" /> Post a new job
              </Button>
            ) : null}
          </div>

          {view === "jobs" && bannerVisible ? (
            <section className="jc-promo-banner" aria-label="Hiring plan offer">
              <Button type="button" variant="ghost" size="icon" className="jc-banner-dismiss" aria-label="Dismiss hiring offer" onClick={() => setBannerVisible(false)}>
                <X aria-hidden="true" />
              </Button>
              <div className="jc-promo-copy">
                <span className="jc-promo-eyebrow">JOB CARE · HIRING UTSAV</span>
                <h2>Save on a year of hiring.</h2>
                <p>Find active job openings and manage applications in one place.</p>
                <Button type="button" variant="secondary" onClick={() => setView("credits")}>
                  Explore plans <ArrowUpRight aria-hidden="true" />
                </Button>
              </div>
              <PromoOffer
                label="22 JOB CREDITS"
                amount={JOB_CARE_TERMS.creditPack.amountRupees}
                previous={JOB_CARE_TERMS.creditPack.previousAmountRupees}
                note="Multiple-city hiring"
                discount={JOB_CARE_TERMS.creditPack.discountPercent}
              />
              <PromoOffer
                label="UNLIMITED · 1 YEAR"
                amount={JOB_CARE_TERMS.unlimitedPlan.amountRupees}
                previous={JOB_CARE_TERMS.unlimitedPlan.previousAmountRupees}
                note="1 active slot · 1,000 database credits"
                discount={JOB_CARE_TERMS.unlimitedPlan.discountPercent}
              />
            </section>
          ) : null}

          {view === "jobs" ? (
            <JobsPanel
              jobs={filteredJobs}
              total={jobs.length}
              applicationCounts={applicationCounts}
              search={jobSearch}
              onSearch={setJobSearch}
              onCreate={openNewJob}
              onEdit={openEditJob}
              onActivate={setActivationJob}
              onClose={closeJob}
              onDuplicate={duplicateJob}
              onDelete={setDeleteJob}
            />
          ) : null}
          {view === "applicants" ? <ApplicantsPanel /> : null}
          {view === "database" ? <CandidatePanel profile={profile} /> : null}
          {view === "reports" ? <ReportsPanel jobs={jobs} activeJobs={activeJobs} /> : null}
          {view === "credits" ? <CreditsPanel profile={profile} jobs={jobs} /> : null}
          {view === "billing" ? <BillingPanel profile={profile} /> : null}
        </main>
      </div>

      <JobEditorDialog open={jobDialogOpen} onOpenChange={setJobDialogOpen} job={editingJob} employerId={profile.id} />
      <ActivationDialog job={activationJob} profile={profile} onOpenChange={(open) => { if (!open) setActivationJob(null); }} />
      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} profile={profile} />
      <AlertDialog open={Boolean(deleteJob)} onOpenChange={(open) => { if (!open) setDeleteJob(null); }}>
        <AlertDialogContent className="jc-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this job?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleteJob?.title ?? "This job"}” and its applications will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="jc-dialog-footer">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="jc-danger-action" onClick={(event) => { event.preventDefault(); void confirmDelete(); }}>
              Delete job
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SupportWidget open={chatOpen} onOpenChange={setChatOpen} />
    </div>
  );
}

function PromoOffer({
  label,
  amount,
  previous,
  note,
  discount,
}: {
  label: string;
  amount: number;
  previous: number;
  note: string;
  discount: number;
}) {
  return (
    <Card className="jc-promo-offer rounded-md shadow-none">
      <span className="jc-promo-offer-label">{label}</span>
      <div className="jc-promo-price-row">
        <strong>{formatInr(amount)}</strong>
        <del>{formatInr(previous)}</del>
        <Badge className="jc-discount-badge">{discount}% off</Badge>
      </div>
      <p>{note}</p>
      <p className="jc-payment-hint">Payments are not set up yet.</p>
    </Card>
  );
}

function JobsPanel({
  jobs,
  total,
  applicationCounts,
  search,
  onSearch,
  onCreate,
  onEdit,
  onActivate,
  onClose,
  onDuplicate,
  onDelete,
}: {
  jobs: JobRow[];
  total: number;
  applicationCounts: Record<string, number>;
  search: string;
  onSearch: (value: string) => void;
  onCreate: () => void;
  onEdit: (job: JobRow) => void;
  onActivate: (job: JobRow) => void;
  onClose: (job: JobRow) => void;
  onDuplicate: (job: JobRow) => void;
  onDelete: (job: JobRow) => void;
}) {
  const [filter, setFilter] = useState("all");
  const byStatus = jobs.filter((job) => filter === "all" || job.status === filter);
  const options = [
    { value: "all", label: `All jobs (${total})` },
    { value: "draft", label: "Drafts" },
    { value: "active", label: "Active" },
    { value: "closed", label: "Closed" },
  ];

  return (
    <section className="jc-section" aria-label="Job listings">
      <div className="jc-jobs-toolbar">
        <div className="jc-filter-tabs" role="tablist" aria-label="Filter jobs">
          {options.map((option) => (
            <Button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={filter === option.value}
              variant={filter === option.value ? "secondary" : "ghost"}
              className={filter === option.value ? "is-current" : undefined}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        <div className="jc-search-field">
          <Search aria-hidden="true" />
          <Input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search title or location" aria-label="Search job title or location" />
        </div>
      </div>

      {byStatus.length ? (
        <div className="jc-job-list">
          {byStatus.map((job) => (
            <Card key={job.id} className="jc-job-card rounded-md shadow-none">
              <div className="jc-job-card-main">
                <div className="jc-job-title-line">
                  <h2>{job.title}</h2>
                  <Badge className={`jc-status-badge jc-status-badge--${job.status}`}>{statusLabels[job.status] ?? job.status}</Badge>
                </div>
                <p className="jc-job-meta">
                  <span><MapPin aria-hidden="true" />{job.location}</span>
                  <span>{job.category}</span>
                  <span>{job.job_type}</span>
                  <span>{formatDate(job.created_at)}</span>
                </p>
                <div className="jc-job-facts">
                  <span>{salaryText(job)}</span>
                  <span>{job.openings} {job.openings === 1 ? "opening" : "openings"}</span>
                  <span>{applicationCounts[job.id] ?? 0} {(applicationCounts[job.id] ?? 0) === 1 ? "applicant" : "applicants"}</span>
                </div>
                {job.status === "draft" ? (
                  <p className="jc-job-notice">Finish posting to start receiving applications.</p>
                ) : job.status === "closed" ? (
                  <p className="jc-job-notice">This job is closed and hidden from candidates.</p>
                ) : null}
              </div>
              <div className="jc-job-actions">
                <Button type="button" variant="outline" size="sm" onClick={() => job.status === "active" ? onClose(job) : onActivate(job)}>
                  {job.status === "active" ? "Close job" : job.status === "closed" ? "Reopen" : "Finish posting"}
                </Button>
                <details className="jc-action-menu">
                  <summary aria-label={`More actions for ${job.title}`} title="More job actions"><MoreHorizontal aria-hidden="true" /></summary>
                  <div className="jc-action-menu-popover">
                    <Button type="button" variant="ghost" onClick={() => onEdit(job)}><Pencil aria-hidden="true" />Edit</Button>
                    <Button type="button" variant="ghost" onClick={() => onDuplicate(job)}><BriefcaseBusiness aria-hidden="true" />Duplicate</Button>
                    <Button type="button" variant="ghost" className="jc-danger-text" onClick={() => onDelete(job)}><X aria-hidden="true" />Delete</Button>
                  </div>
                </details>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="jc-empty-state">
          <span className="jc-empty-icon"><LayoutDashboard aria-hidden="true" /></span>
          <h2>{total ? "No jobs match this filter" : "Your first opening starts here"}</h2>
          <p>{total ? "Try another status or search term." : "Create a draft, then publish it when you’re ready to hire."}</p>
          {!total ? <Button type="button" onClick={onCreate}><Plus aria-hidden="true" />Post a new job</Button> : null}
        </div>
      )}
    </section>
  );
}

function ApplicantsPanel() {
  const queryClient = useQueryClient();
  const { data: applications = [], isLoading, error } = useQuery(applicationsQueryOptions());

  async function updateStatus(application: ApplicationRow, status: string) {
    const { error: updateError } = await supabase.rpc("update_my_application_status", {
      p_application_id: application.id,
      p_status: status,
    });
    if (updateError) toast.error(getErrorMessage(updateError));
    else {
      await queryClient.invalidateQueries({ queryKey: ["jobcare", "applications"] });
      toast.success("Application status updated.");
    }
  }

  return (
    <section className="jc-section">
      <div className="jc-section-header">
        <div>
          <h2>Applications for your active jobs</h2>
          <p>Review each person and update their hiring stage.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void queryClient.invalidateQueries({ queryKey: ["jobcare", "applications"] })}>
          <ArrowDownToLine aria-hidden="true" />Refresh
        </Button>
      </div>
      {error ? <InlineError error={error} /> : null}
      {isLoading ? <LoadingState label="Loading applicants" /> : applications.length ? (
        <Card className="jc-table-card rounded-md shadow-none">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead><TableHead>Job</TableHead><TableHead>Phone</TableHead><TableHead>Applied</TableHead><TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.map((application) => (
                <TableRow key={application.id}>
                  <TableCell><strong>{application.candidate_name}</strong>{application.candidate_role ? <small className="jc-table-subtext">{application.candidate_role}</small> : null}</TableCell>
                  <TableCell>{application.job_title}</TableCell>
                  <TableCell><a className="jc-phone-link" href={`tel:${application.candidate_phone.replace(/[^\d+]/g, "")}`}>{application.candidate_phone}</a></TableCell>
                  <TableCell>{formatDate(application.applied_at)}</TableCell>
                  <TableCell>
                    <Select value={application.status} onValueChange={(value) => void updateStatus(application, value)}>
                      <SelectTrigger aria-label={`Application status for ${application.candidate_name}`} className="jc-status-select"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {APPLICATION_STATUSES.map((status) => <SelectItem key={status} value={status}>{status[0]?.toUpperCase()}{status.slice(1)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <div className="jc-empty-state jc-empty-state--compact">
          <span className="jc-empty-icon"><Users aria-hidden="true" /></span>
          <h2>No applications yet</h2>
          <p>Applications for your active jobs will appear here.</p>
        </div>
      )}
    </section>
  );
}

function CandidatePanel({ profile }: { profile: ProfileRow }) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [visiblePhones, setVisiblePhones] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: candidates = [], isLoading, error } = useQuery(candidateQueryOptions(query.trim()));
  const { data: unlocks = [] } = useQuery(unlocksQueryOptions());
  const unlockedIds = useMemo(() => new Set(unlocks.map((unlock) => unlock.candidate_id)), [unlocks]);

  async function reveal(candidate: CandidateRow) {
    setBusyId(candidate.id);
    const { data, error: unlockError } = await supabase.rpc("unlock_candidate_contact", {
      p_candidate_id: candidate.id,
    });
    if (unlockError) {
      toast.error(getErrorMessage(unlockError));
    } else {
      const phone = unlockedPhone(data);
      if (phone) setVisiblePhones((current) => ({ ...current, [candidate.id]: phone }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["jobcare", "profile"] }),
        queryClient.invalidateQueries({ queryKey: ["jobcare", "candidate-unlocks"] }),
      ]);
      toast.success(unlockedIds.has(candidate.id) ? "Candidate contact opened." : "Phone number unlocked.");
    }
    setBusyId(null);
  }

  return (
    <section className="jc-section">
      <div className="jc-section-header">
        <div>
          <h2>Find candidates by skill or city</h2>
          <p>{profile.db_credits} database credits available · one credit reveals a phone number.</p>
        </div>
        <div className="jc-search-field jc-search-field--wide">
          <Search aria-hidden="true" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “driver Bengaluru”" aria-label="Search candidates by skill or city" />
        </div>
      </div>
      {error ? <InlineError error={error} /> : null}
      {isLoading ? <LoadingState label="Searching candidates" /> : candidates.length ? (
        <div className="jc-candidate-grid">
          {candidates.map((candidate) => {
            const phone = visiblePhones[candidate.id];
            const alreadyUnlocked = unlockedIds.has(candidate.id);
            const skills = skillList(candidate.skills);
            return (
              <Card key={candidate.id} className="jc-candidate-card rounded-md shadow-none">
                <div className="jc-candidate-heading">
                  <Avatar className="jc-candidate-avatar"><AvatarFallback>{candidate.name.slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
                  <div><h3>{candidate.name}</h3><p>{candidate.role || "Candidate"}</p></div>
                </div>
                <div className="jc-candidate-details">
                  <span><MapPin aria-hidden="true" />{[candidate.area, candidate.city].filter(Boolean).join(", ") || "Location not listed"}</span>
                  <span>{candidate.experience || "Experience not listed"}</span>
                  {candidate.expected_salary ? <span>{candidate.expected_salary}</span> : null}
                </div>
                {skills.length ? <div className="jc-skill-list">{skills.map((skill) => <Badge key={skill} variant="secondary">{skill}</Badge>)}</div> : null}
                <div className="jc-candidate-contact">
                  {phone ? (
                    <><a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a><Check aria-label="Contact unlocked" /></>
                  ) : (
                    <><span>{alreadyUnlocked ? "Contact already unlocked" : "Phone number hidden"}</span><Button type="button" size="sm" variant="outline" disabled={busyId === candidate.id} onClick={() => void reveal(candidate)}>
                      {busyId === candidate.id ? "Opening…" : alreadyUnlocked ? "View contact" : `Unlock · ${JOB_CARE_TERMS.candidateContactCreditCost} credit`}
                    </Button></>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="jc-empty-state jc-empty-state--compact">
          <span className="jc-empty-icon"><Database aria-hidden="true" /></span>
          <h2>No candidates available</h2>
          <p>Candidate profiles from your existing data will appear here after they are imported.</p>
        </div>
      )}
    </section>
  );
}

function ReportsPanel({ jobs, activeJobs }: { jobs: JobRow[]; activeJobs: number }) {
  const { data: applications = [], isLoading } = useQuery(applicationsQueryOptions());
  const { data: unlocks = [] } = useQuery(unlocksQueryOptions());
  const shortlisted = applications.filter((application) => ["shortlisted", "interviewed", "hired"].includes(application.status)).length;
  const hired = applications.filter((application) => application.status === "hired").length;
  const percent = (value: number) => applications.length ? Math.round((value * 100) / applications.length) : 0;

  if (isLoading) return <LoadingState label="Loading hiring reports" />;

  return (
    <section className="jc-section">
      <div className="jc-metric-grid">
        <MetricCard label="Active jobs" value={activeJobs} icon={<BriefcaseBusiness aria-hidden="true" />} />
        <MetricCard label="Applications received" value={applications.length} icon={<Users aria-hidden="true" />} />
        <MetricCard label="Candidates contacted" value={unlocks.length} icon={<Database aria-hidden="true" />} />
        <MetricCard label="Hired successfully" value={hired} icon={<Check aria-hidden="true" />} />
      </div>
      <Card className="jc-funnel-card rounded-md shadow-none">
        <div className="jc-section-header">
          <div><h2>Candidate funnel</h2><p>{jobs.length} jobs across all statuses</p></div>
        </div>
        <FunnelRow label="Applied" count={applications.length} percent={applications.length ? 100 : 0} />
        <FunnelRow label="Shortlisted / interviewed" count={shortlisted} percent={percent(shortlisted)} />
        <FunnelRow label="Hired" count={hired} percent={percent(hired)} />
      </Card>
    </section>
  );
}

function MetricCard({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <Card className="jc-metric-card rounded-md shadow-none">
      <span className="jc-metric-icon">{icon}</span>
      <p>{label}</p>
      <strong>{value}</strong>
    </Card>
  );
}

function FunnelRow({ label, count, percent }: { label: string; count: number; percent: number }) {
  return (
    <div className="jc-funnel-row">
      <div className="jc-funnel-label"><span>{label}</span><strong>{count} <small>({percent}%)</small></strong></div>
      <div className="jc-funnel-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${label} share`}>
        <div className="jc-funnel-bar" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function CreditsPanel({ profile, jobs }: { profile: ProfileRow; jobs: JobRow[] }) {
  const activeJobs = jobs.filter((job) => job.status === "active").length;
  const unlimited = profile.unlimited_until && profile.unlimited_until >= new Date().toISOString().slice(0, 10);

  return (
    <section className="jc-section">
      <div className="jc-metric-grid jc-metric-grid--two">
        <Card className="jc-credit-summary rounded-md shadow-none">
          <div className="jc-credit-summary-top"><span className="jc-metric-icon"><BriefcaseBusiness aria-hidden="true" /></span><span>Job posting credits</span></div>
          <strong>{unlimited ? "Unlimited" : profile.job_credits}</strong>
          <p>{unlimited ? `Plan valid through ${formatDate(profile.unlimited_until)}` : "Job activation is free while payment setup is pending."}</p>
        </Card>
        <Card className="jc-credit-summary rounded-md shadow-none">
          <div className="jc-credit-summary-top"><span className="jc-metric-icon"><Database aria-hidden="true" /></span><span>Candidate database credits</span></div>
          <strong>{profile.db_credits}</strong>
          <p>{activeJobs} active {activeJobs === 1 ? "job" : "jobs"} · one credit reveals one candidate contact.</p>
        </Card>
      </div>

      <div className="jc-section-header jc-plan-section-heading">
        <div><h2>Annual hiring plans</h2><p>Plan details from the current Job Care offer.</p></div>
      </div>
      <div className="jc-plan-grid">
        <PlanCard
          name="Job Credits Pack"
          amount={JOB_CARE_TERMS.creditPack.amountRupees}
          previous={JOB_CARE_TERMS.creditPack.previousAmountRupees}
          detail={`${JOB_CARE_TERMS.creditPack.jobCredits} job posting credits · ${JOB_CARE_TERMS.creditPack.monthlyRateRupees}/month`}
          discount={JOB_CARE_TERMS.creditPack.discountPercent}
        />
        <PlanCard
          name="Hiring Utsav Unlimited"
          amount={JOB_CARE_TERMS.unlimitedPlan.amountRupees}
          previous={JOB_CARE_TERMS.unlimitedPlan.previousAmountRupees}
          detail={`Unlimited job posts · ${JOB_CARE_TERMS.unlimitedPlan.databaseCredits.toLocaleString("en-IN")} candidate credits · ${JOB_CARE_TERMS.annualTermDays} days`}
          discount={JOB_CARE_TERMS.unlimitedPlan.discountPercent}
          featured
        />
      </div>
      <div className="jc-payment-pending" role="status">
        <CreditCard aria-hidden="true" />
        <p>Payments are not set up yet. Contact the app owner to enable purchases.</p>
      </div>
    </section>
  );
}

function PlanCard({
  name,
  amount,
  previous,
  detail,
  discount,
  featured = false,
}: {
  name: string;
  amount: number;
  previous: number;
  detail: string;
  discount: number;
  featured?: boolean;
}) {
  return (
    <Card className={`jc-plan-card rounded-md shadow-none${featured ? " is-featured" : ""}`}>
      <div className="jc-plan-card-heading"><span>{name}</span><Badge className="jc-discount-badge">{discount}% off</Badge></div>
      <div className="jc-plan-price"><strong>{formatInr(amount)}</strong><del>{formatInr(previous)}</del></div>
      <p>{detail}</p>
      <Button type="button" variant="outline" disabled title="Payments are not set up yet">
        Payments not set up
      </Button>
    </Card>
  );
}

function BillingPanel({ profile }: { profile: ProfileRow }) {
  const { data: invoices = [], isLoading, error } = useQuery(invoicesQueryOptions());

  function printInvoice(invoice: { number: string; plan: string; amount: number; status: string; created_at: string }) {
    const popup = window.open("", "_blank");
    if (!popup) {
      toast.error("Allow pop-ups to print the invoice.");
      return;
    }
    popup.opener = null;
    popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(invoice.number || "Job Care invoice")}</title></head><body><main><h1>Job Care</h1><p>Payment receipt</p><hr><p><strong>Invoice:</strong> ${escapeHtml(invoice.number)}<br><strong>Date:</strong> ${escapeHtml(formatDate(invoice.created_at))}<br><strong>Billed to:</strong> ${escapeHtml(profile.full_name)}${profile.company ? `, ${escapeHtml(profile.company)}` : ""}</p><table><tbody><tr><th align="left">Plan</th><td>${escapeHtml(invoice.plan)}</td></tr><tr><th align="left">Amount</th><td>${escapeHtml(formatInr(invoice.amount))}</td></tr><tr><th align="left">Status</th><td>${escapeHtml(invoice.status)}</td></tr></tbody></table><p>Use your browser’s print option to save a copy.</p></main></body></html>`);
    popup.document.close();
    popup.focus();
    popup.print();
  }

  return (
    <section className="jc-section">
      <div className="jc-section-header">
        <div><h2>Recent invoices</h2><p>Receipts for completed purchases.</p></div>
      </div>
      {error ? <InlineError error={error} /> : null}
      {isLoading ? <LoadingState label="Loading invoices" /> : invoices.length ? (
        <Card className="jc-table-card rounded-md shadow-none">
          <Table>
            <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Date</TableHead><TableHead>Plan</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead>Receipt</TableHead></TableRow></TableHeader>
            <TableBody>
              {invoices.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell><strong>{invoice.number || "—"}</strong></TableCell>
                  <TableCell>{formatDate(invoice.created_at)}</TableCell>
                  <TableCell>{invoice.plan}</TableCell>
                  <TableCell><strong>{formatInr(invoice.amount)}</strong></TableCell>
                  <TableCell><Badge className="jc-invoice-status">{invoice.status}</Badge></TableCell>
                  <TableCell><Button type="button" variant="ghost" size="sm" onClick={() => printInvoice(invoice)}><ArrowDownToLine aria-hidden="true" />Print</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <div className="jc-empty-state jc-empty-state--compact">
          <span className="jc-empty-icon"><FileText aria-hidden="true" /></span>
          <h2>No invoices yet</h2>
          <p>Completed purchases will appear here.</p>
        </div>
      )}
    </section>
  );
}

type ChatMessage = { from: "agent" | "you"; text: string };

function chatReply(text: string): string {
  const normalized = text.toLowerCase();
  if (/credit/.test(normalized)) return `Job activation is free while payment setup is pending. New accounts receive ${JOB_CARE_TERMS.newEmployerJobCredits} job-posting credits once at registration; candidate contact details use database credits.`;
  if (/post|job|publish/.test(normalized)) return "Create a job draft, then choose Finish posting to activate it for free while payment setup is pending.";
  if (/candidate|resume|database|phone/.test(normalized)) return "Use Candidate database to search by skill or city. Revealing a phone number uses one database credit.";
  if (/bill|invoice|plan|price|pay/.test(normalized)) return "Invoices appear under Billing. Current plan details are listed under Credits & plans.";
  return "Thanks for your message. This assistant is not connected to a live agent yet. Try asking about credits, jobs, candidates, or billing.";
}

function SupportWidget({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { from: "agent", text: "Hello! How can I help with your job posting or candidates today?" },
  ]);
  const [draft, setDraft] = useState("");

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages((current) => [...current, { from: "you", text }, { from: "agent", text: chatReply(text) }]);
    setDraft("");
  }

  return (
    <div className="jc-support-widget">
      {open ? (
        <section className="jc-chat-window" aria-label="Job Care support assistant">
          <header className="jc-chat-header"><div><strong>Job Care support</strong><small>Guidance for hiring tasks</small></div><Button type="button" variant="ghost" size="icon" aria-label="Close support chat" onClick={() => onOpenChange(false)}><X /></Button></header>
          <div className="jc-chat-messages" aria-live="polite">
            {messages.map((message, index) => <p key={`${message.from}-${index}`} className={`jc-chat-bubble${message.from === "you" ? " is-you" : ""}`}>{message.text}</p>)}
          </div>
          <form className="jc-chat-form" onSubmit={sendMessage}>
            <Input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about jobs or credits" aria-label="Message support" />
            <Button type="submit" size="icon" aria-label="Send message" disabled={!draft.trim()}><Send aria-hidden="true" /></Button>
          </form>
        </section>
      ) : null}
      <Button type="button" size="icon" className="jc-chat-launcher" aria-label={open ? "Close support chat" : "Open support chat"} onClick={() => onOpenChange(!open)}>
        {open ? <X aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
      </Button>
    </div>
  );
}

function InlineError({ error }: { error: unknown }) {
  return <p className="jc-inline-error" role="alert">{getErrorMessage(error)}</p>;
}

function LoadingState({ label }: { label: string }) {
  return <div className="jc-loading-state" role="status">{label}…</div>;
}