import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowLeft, BriefcaseBusiness, MapPin, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatInr } from "@/lib/jobcare-data";

const jobListingsSchema = z.array(z.object({
  id: z.string().uuid(),
  title: z.string(),
  category: z.string(),
  job_type: z.string(),
  location: z.string(),
  min_salary: z.number(),
  max_salary: z.number(),
  openings: z.number(),
  description: z.string(),
  company: z.string(),
  created_at: z.string(),
}));

const applicationResponseSchema = z.object({
  created: z.boolean(),
  message: z.string(),
});

type PublicJob = z.infer<typeof jobListingsSchema>[number];

function payRange(job: PublicJob): string | null {
  if (!job.min_salary && !job.max_salary) return null;
  if (job.min_salary && job.max_salary) return `${formatInr(job.min_salary)}–${formatInr(job.max_salary)} / month`;
  return `${formatInr(job.min_salary || job.max_salary)} / month`;
}

export function PublicJobsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedJob, setSelectedJob] = useState<PublicJob | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formMessage, setFormMessage] = useState("");
  const [formError, setFormError] = useState("");
  const applyPanelRef = useRef<HTMLElement | null>(null);

  const { data: jobs = [], isLoading, error } = useQuery({
    queryKey: ["jobcare", "public-listings", searchQuery],
    queryFn: async () => {
      const suffix = searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : "";
      const response = await fetch(`/api/public/jobs${suffix}`);
      if (!response.ok) throw new Error("Job listings are temporarily unavailable.");
      const payload: unknown = await response.json();
      return jobListingsSchema.parse(payload);
    },
  });

  function searchJobs(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearchQuery(searchInput.trim().slice(0, 120));
  }

  function chooseJob(job: PublicJob) {
    setSelectedJob(job);
    setConsent(false);
    setFormMessage("");
    setFormError("");
    window.setTimeout(() => applyPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  }

  function clearSelection() {
    setSelectedJob(null);
    setConsent(false);
    setFormMessage("");
    setFormError("");
  }

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedJob) return;
    const form = event.currentTarget;
    setBusy(true);
    setFormError("");
    setFormMessage("");
    const values = new FormData(event.currentTarget);
    const skills = String(values.get("skills") ?? "")
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean)
      .slice(0, 20);

    try {
      const response = await fetch(`/api/public/jobs/${encodeURIComponent(selectedJob.id)}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: String(values.get("name") ?? "").trim(),
          phone: String(values.get("phone") ?? "").trim(),
          role: String(values.get("role") ?? "").trim(),
          city: String(values.get("city") ?? "").trim(),
          area: String(values.get("area") ?? "").trim(),
          experience: String(values.get("experience") ?? "").trim(),
          skills,
          consent,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const failure = z.object({ detail: z.string().optional() }).safeParse(payload);
        throw new Error(failure.success ? failure.data.detail || "Your application could not be submitted." : "Your application could not be submitted.");
      }
      const result = applicationResponseSchema.parse(payload);
      setFormMessage(result.message);
      form.reset();
      setConsent(false);
    } catch (submitError) {
      setFormError(submitError instanceof Error ? submitError.message : "Your application could not be submitted.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="jc-public-shell">
      <header className="jc-public-header">
        <a className="jc-brand" href="/jobs" aria-label="Job Care jobs home">
          <span className="jc-brand-mark"><BriefcaseBusiness aria-hidden="true" /></span>
          <span>Job<span className="jc-brand-accent">Care</span></span>
        </a>
        <a className="jc-employer-link" href="/">Employer portal <span aria-hidden="true">↗</span></a>
      </header>

      <main className="jc-public-content">
        <section className="jc-jobs-intro">
          <p className="jc-kicker">JOB CARE OPPORTUNITIES</p>
          <h1>Find work that works for you.</h1>
          <p>Explore active openings and apply directly to the employer.</p>
          <form className="jc-public-search" onSubmit={searchJobs}>
            <Label htmlFor="public-job-search" className="sr-only">Search jobs or locations</Label>
            <Search aria-hidden="true" />
            <Input id="public-job-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} maxLength={120} placeholder="Job title, skill, or city" />
            <Button type="submit">Search jobs</Button>
          </form>
        </section>

        <section className="jc-public-results" aria-labelledby="open-jobs-heading">
          <div className="jc-public-section-heading">
            <div><h2 id="open-jobs-heading">Open positions</h2><p>{jobs.length} {jobs.length === 1 ? "job" : "jobs"}</p></div>
          </div>
          {error ? <p className="jc-inline-error" role="alert">{error instanceof Error ? error.message : "Could not load open jobs."}</p> : null}
          {isLoading ? <p className="jc-loading-state" role="status">Loading open positions…</p> : jobs.length ? (
            <div className="jc-public-job-list">
              {jobs.map((job) => (
                <Card key={job.id} className="jc-public-job-card rounded-md shadow-none">
                  <div className="jc-public-job-copy">
                    <h3>{job.title}</h3>
                    <p className="jc-company-name">{job.company || "Employer"}</p>
                    <div className="jc-public-job-facts">
                      <span><MapPin aria-hidden="true" />{job.location}</span>
                      <span>{job.job_type}</span>
                      <span>{job.category}</span>
                      {payRange(job) ? <span>{payRange(job)}</span> : null}
                      <span>{job.openings} {job.openings === 1 ? "opening" : "openings"}</span>
                    </div>
                    {job.description ? <p className="jc-public-job-description">{job.description}</p> : null}
                  </div>
                  <Button type="button" variant="outline" onClick={() => chooseJob(job)}>Apply now</Button>
                </Card>
              ))}
            </div>
          ) : (
            <div className="jc-empty-state jc-public-empty">
              <span className="jc-empty-icon"><BriefcaseBusiness aria-hidden="true" /></span>
              <h2>{searchQuery ? "No positions match your search" : "No open positions right now"}</h2>
              <p>{searchQuery ? "Try a different job title or city." : "Please check back soon for new opportunities."}</p>
            </div>
          )}
        </section>

        {selectedJob ? (
          <section className="jc-apply-panel" ref={applyPanelRef} aria-labelledby="apply-heading">
            <Button type="button" variant="ghost" className="jc-back-link" onClick={clearSelection}><ArrowLeft aria-hidden="true" />Back to jobs</Button>
            {formMessage ? (
              <div className="jc-application-success" role="status">
                <span className="jc-success-mark">✓</span>
                <h2>Application submitted</h2>
                <p>{formMessage}</p>
                <Button type="button" variant="outline" onClick={clearSelection}>Continue browsing</Button>
              </div>
            ) : (
              <>
                <h2 id="apply-heading">Apply for this job</h2>
                <p className="jc-selected-job">{selectedJob.title} · {selectedJob.company || "Employer"} · {selectedJob.location}</p>
                <form className="jc-form" onSubmit={submitApplication}>
                  <div className="jc-form-grid">
                    <div className="jc-field"><Label htmlFor="candidate-name">Full name</Label><Input id="candidate-name" name="name" maxLength={200} autoComplete="name" required /></div>
                    <div className="jc-field"><Label htmlFor="candidate-phone">Mobile number</Label><Input id="candidate-phone" name="phone" type="tel" maxLength={20} autoComplete="tel" required /></div>
                    <div className="jc-field"><Label htmlFor="candidate-role">Current role</Label><Input id="candidate-role" name="role" maxLength={200} /></div>
                    <div className="jc-field"><Label htmlFor="candidate-city">City</Label><Input id="candidate-city" name="city" maxLength={100} autoComplete="address-level2" /></div>
                    <div className="jc-field"><Label htmlFor="candidate-area">Area</Label><Input id="candidate-area" name="area" maxLength={100} /></div>
                    <div className="jc-field"><Label htmlFor="candidate-experience">Experience</Label><Input id="candidate-experience" name="experience" maxLength={50} placeholder="e.g. 2 years" /></div>
                  </div>
                  <div className="jc-field"><Label htmlFor="candidate-skills">Skills (comma separated)</Label><Input id="candidate-skills" name="skills" maxLength={500} placeholder="e.g. sales, customer service" /></div>
                  <div className="jc-consent-row">
                    <Checkbox id="application-consent" checked={consent} onCheckedChange={(checked) => setConsent(checked === true)} />
                    <Label htmlFor="application-consent">I agree that Job Care may share the details I submit with the employer for this job application.</Label>
                  </div>
                  <p className="jc-privacy-note">Your application details are used to process this application and are not added to the searchable candidate database through this form.</p>
                  {formError ? <p className="jc-form-error" role="alert">{formError}</p> : null}
                  <Button type="submit" disabled={!consent || busy}>{busy ? "Submitting…" : "Submit application"}</Button>
                </form>
              </>
            )}
          </section>
        ) : null}
      </main>

      <footer className="jc-public-footer">Job Care · Find your next opportunity</footer>
    </div>
  );
}