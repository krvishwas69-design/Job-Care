import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { BriefcaseBusiness, MailCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    setRecoveryReady(hash.get("type") === "recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? "");
    const confirmation = String(values.get("confirmation") ?? "");

    try {
      if (!recoveryReady) throw new Error("Open the password reset link from your email first.");
      if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");
      if (password !== confirmation) throw new Error("The passwords do not match.");
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      await supabase.auth.signOut();
      setComplete(true);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="jc-auth-layout jc-auth-layout--single">
      <section className="jc-auth-story" aria-label="Job Care">
        <a className="jc-brand" href="/jobs" aria-label="Job Care job listings">
          <span className="jc-brand-mark"><BriefcaseBusiness aria-hidden="true" /></span>
          <span>Job<span className="jc-brand-accent">Care</span></span>
        </a>
        <div className="jc-auth-story-copy">
          <p className="jc-kicker">ACCOUNT SECURITY</p>
          <h1>Choose a new password.</h1>
          <p>Your account stays yours. Only your password changes.</p>
        </div>
        <a className="jc-auth-public-link" href="/jobs">Browse open jobs <span aria-hidden="true">↗</span></a>
      </section>
      <section className="jc-auth-panel-wrap">
        <div className="jc-auth-panel">
          {complete ? (
            <div className="jc-auth-complete" role="status">
              <MailCheck aria-hidden="true" />
              <h2>Password updated</h2>
              <p>Sign in with your new password to continue.</p>
              <Button type="button" className="jc-submit-button" onClick={() => navigate({ to: "/auth" })}>
                Return to sign in
              </Button>
            </div>
          ) : (
            <>
              <p className="jc-kicker">JOB CARE</p>
              <h2>Reset your password</h2>
              <p className="jc-auth-intro">Use at least 8 characters.</p>
              <form className="jc-form" onSubmit={handleSubmit}>
                <div className="jc-field">
                  <Label htmlFor="reset-password">New password</Label>
                  <Input id="reset-password" name="password" type="password" minLength={8} autoComplete="new-password" required />
                </div>
                <div className="jc-field">
                  <Label htmlFor="reset-confirmation">Confirm new password</Label>
                  <Input id="reset-confirmation" name="confirmation" type="password" minLength={8} autoComplete="new-password" required />
                </div>
                {error ? <p className="jc-form-error" role="alert">{error}</p> : null}
                <Button type="submit" className="jc-submit-button" disabled={busy || !recoveryReady}>
                  {busy ? "Updating…" : "Save new password"}
                </Button>
                {!recoveryReady ? <p className="jc-form-error" role="status">Open the secure link sent to your email.</p> : null}
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}