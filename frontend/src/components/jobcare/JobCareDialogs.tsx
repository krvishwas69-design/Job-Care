import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, PencilLine } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { APPLICATION_STATUSES, JOB_CATEGORIES, JOB_TYPES } from "@/lib/jobcare-constants";
import { formatDate, getErrorMessage, type JobRow, type ProfileRow } from "@/lib/jobcare-data";
import { supabase } from "@/integrations/supabase/client";

type JobDraft = {
  title: string;
  category: string;
  job_type: string;
  location: string;
  openings: string;
  min_salary: string;
  max_salary: string;
  description: string;
};

const newJobDraft: JobDraft = {
  title: "",
  category: "Telecaller",
  job_type: "Full Time",
  location: "Bengaluru/Bangalore",
  openings: "5",
  min_salary: "18000",
  max_salary: "28000",
  description: "",
};

export function JobEditorDialog({
  open,
  onOpenChange,
  job,
  employerId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job: JobRow | null;
  employerId: string;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<JobDraft>(newJobDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setDraft(
      job
        ? {
            title: job.title,
            category: job.category,
            job_type: job.job_type,
            location: job.location,
            openings: String(job.openings),
            min_salary: String(job.min_salary),
            max_salary: String(job.max_salary),
            description: job.description,
          }
        : newJobDraft,
    );
    setError("");
  }, [job, open]);

  function updateDraft<K extends keyof JobDraft>(key: K, value: JobDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const minSalary = Number(draft.min_salary) || 0;
    const maxSalary = Number(draft.max_salary) || 0;
    const openings = Number(draft.openings) || 1;
    if (minSalary > 0 && maxSalary > 0 && minSalary > maxSalary) {
      setError("Minimum pay cannot be higher than maximum pay.");
      return;
    }

    setBusy(true);
    const values = {
      title: draft.title.trim(),
      category: draft.category,
      job_type: draft.job_type,
      location: draft.location.trim(),
      openings,
      min_salary: minSalary,
      max_salary: maxSalary,
      description: draft.description.trim(),
    };

    try {
      const result = job
        ? await supabase.from("jobs").update(values).eq("id", job.id).select("id").single()
        : await supabase.from("jobs").insert({ ...values, employer_id: employerId }).select("id").single();
      if (result.error) throw result.error;
      await queryClient.invalidateQueries({ queryKey: ["jobcare", "jobs"] });
      toast.success(job ? "Job details saved." : "Job saved as a draft.");
      onOpenChange(false);
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="jc-dialog sm:max-w-2xl">
        <DialogHeader>
          <div className="jc-dialog-icon"><PencilLine aria-hidden="true" /></div>
          <DialogTitle>{job ? "Edit job opening" : "Post a new job opening"}</DialogTitle>
          <DialogDescription>
            {job ? "Update the role details shown to candidates." : "Add the role details now; new posts start as drafts."}
          </DialogDescription>
        </DialogHeader>
        <form className="jc-form" onSubmit={handleSubmit}>
          <div className="jc-field">
            <Label htmlFor="job-title">Job title</Label>
            <Input id="job-title" value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} maxLength={300} required placeholder="e.g. Telecaller – Sales" />
          </div>
          <div className="jc-form-grid">
            <div className="jc-field">
              <Label>Department / category</Label>
              <Select value={draft.category} onValueChange={(value) => updateDraft("category", value)}>
                <SelectTrigger aria-label="Department or category"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {!JOB_CATEGORIES.some((item) => item.value === draft.category) ? (
                    <SelectItem value={draft.category}>{draft.category}</SelectItem>
                  ) : null}
                  {JOB_CATEGORIES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="jc-field">
              <Label>Job type</Label>
              <Select value={draft.job_type} onValueChange={(value) => updateDraft("job_type", value)}>
                <SelectTrigger aria-label="Job type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {JOB_TYPES.map((item) => <SelectItem key={item} value={item}>{item === "Contract" ? "Contractual" : item}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="jc-form-grid">
            <div className="jc-field">
              <Label htmlFor="job-location">City and location</Label>
              <Input id="job-location" value={draft.location} onChange={(event) => updateDraft("location", event.target.value)} maxLength={200} required />
            </div>
            <div className="jc-field">
              <Label htmlFor="job-openings">Number of openings</Label>
              <Input id="job-openings" type="number" min={1} max={100000} value={draft.openings} onChange={(event) => updateDraft("openings", event.target.value)} required />
            </div>
          </div>
          <div className="jc-form-grid">
            <div className="jc-field">
              <Label htmlFor="job-min-salary">Minimum monthly pay (₹)</Label>
              <Input id="job-min-salary" type="number" min={0} value={draft.min_salary} onChange={(event) => updateDraft("min_salary", event.target.value)} />
            </div>
            <div className="jc-field">
              <Label htmlFor="job-max-salary">Maximum monthly pay (₹)</Label>
              <Input id="job-max-salary" type="number" min={0} value={draft.max_salary} onChange={(event) => updateDraft("max_salary", event.target.value)} />
            </div>
          </div>
          <div className="jc-field">
            <Label htmlFor="job-description">Job description and candidate requirements</Label>
            <Textarea id="job-description" value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} rows={4} maxLength={8000} placeholder="Responsibilities, eligibility, and language skills" />
          </div>
          {error ? <p className="jc-form-error" role="alert">{error}</p> : null}
          <DialogFooter className="jc-dialog-footer">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : job ? "Save changes" : "Save as draft"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ActivationDialog({
  job,
  profile,
  onOpenChange,
}: {
  job: JobRow | null;
  profile: ProfileRow;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const hasUnlimited = Boolean(profile.unlimited_until && profile.unlimited_until >= new Date().toISOString().slice(0, 10));

  async function activate() {
    if (!job) return;
    setBusy(true);
    const { error } = await supabase.rpc("activate_my_job", {
      p_job_id: job.id,
      p_plan: hasUnlimited ? "unlimited" : "credit",
    });
    if (error) {
      toast.error(error.message);
    } else {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["jobcare", "jobs"] }),
        queryClient.invalidateQueries({ queryKey: ["jobcare", "profile"] }),
      ]);
      toast.success("Your job is now live.");
      onOpenChange(false);
    }
    setBusy(false);
  }

  return (
    <Dialog open={Boolean(job)} onOpenChange={onOpenChange}>
      <DialogContent className="jc-dialog">
        <DialogHeader>
          <div className="jc-dialog-icon"><CheckCircle2 aria-hidden="true" /></div>
          <DialogTitle>Finish posting</DialogTitle>
          <DialogDescription>{job?.title ?? "Choose how to activate this job."}</DialogDescription>
        </DialogHeader>
        <div className="jc-activation-choice">
          {hasUnlimited ? (
            <>
              <div className="jc-choice-icon"><CheckCircle2 aria-hidden="true" /></div>
              <div>
                <strong>Unlimited plan active</strong>
                <p>Valid through {formatDate(profile.unlimited_until)}. No job credit will be used.</p>
              </div>
            </>
          ) : (
            <>
              <div className="jc-choice-icon"><CheckCircle2 aria-hidden="true" /></div>
              <div>
                <strong>Activation is free for now</strong>
                <p>Job credits will not be deducted until payment setup is connected.</p>
              </div>
            </>
          )}
        </div>
        <DialogFooter className="jc-dialog-footer">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" onClick={activate} disabled={busy}>
            {busy ? "Activating…" : "Activate job"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ProfileDialog({
  open,
  onOpenChange,
  profile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: ProfileRow;
}) {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(profile.full_name);
  const [company, setCompany] = useState(profile.company);
  const [phone, setPhone] = useState(profile.phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setFullName(profile.full_name);
    setCompany(profile.company);
    setPhone(profile.phone);
    setError("");
  }, [open, profile]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const { data, error: saveError } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim(), company: company.trim(), phone: phone.trim() })
      .eq("id", profile.id)
      .select("id, full_name, company, phone, job_credits, db_credits, active_slots, unlimited_until, created_at, updated_at")
      .single();

    if (saveError) {
      setError(getErrorMessage(saveError));
    } else {
      queryClient.setQueryData(["jobcare", "profile"], data);
      await queryClient.invalidateQueries({ queryKey: ["jobcare", "jobs"] });
      toast.success("Recruiter profile updated.");
      onOpenChange(false);
    }
    setBusy(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="jc-dialog">
        <DialogHeader>
          <div className="jc-dialog-icon"><PencilLine aria-hidden="true" /></div>
          <DialogTitle>Recruiter and organization</DialogTitle>
          <DialogDescription>Keep your hiring contact details up to date.</DialogDescription>
        </DialogHeader>
        <form className="jc-form" onSubmit={saveProfile}>
          <div className="jc-field">
            <Label htmlFor="profile-full-name">Full name</Label>
            <Input id="profile-full-name" value={fullName} onChange={(event) => setFullName(event.target.value)} maxLength={300} required />
          </div>
          <div className="jc-field">
            <Label htmlFor="profile-company">Company</Label>
            <Input id="profile-company" value={company} onChange={(event) => setCompany(event.target.value)} maxLength={200} />
          </div>
          <div className="jc-field">
            <Label htmlFor="profile-phone">Contact number</Label>
            <Input id="profile-phone" value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" maxLength={20} />
          </div>
          {error ? <p className="jc-form-error" role="alert">{error}</p> : null}
          <DialogFooter className="jc-dialog-footer">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save profile"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { APPLICATION_STATUSES };