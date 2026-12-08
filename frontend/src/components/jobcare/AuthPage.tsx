import { useState, type FormEvent } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { BriefcaseBusiness, MailCheck } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

type AuthMode = "login" | "register" | "forgot";

export function AuthPage() {
  const navigate = useNavigate();
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setError("");

    const values = new FormData(event.currentTarget);
    const email = String(values.get("email") ?? "").trim().toLowerCase();
    const password = String(values.get("password") ?? "");

    try {
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) throw resetError;
        setNotice("Check your email for a secure password reset link.");
        return;
      }

      if (mode === "register") {
        const fullName = String(values.get("full_name") ?? "").trim();
        const company = String(values.get("company") ?? "").trim();
        const phone = String(values.get("phone") ?? "").trim();
        if (!fullName) throw new Error("Enter your full name to create an account.");
        if (password.length < 8) throw new Error("Choose a password with at least 8 characters.");

        const { data, error: signupError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName, company, phone },
          },
        });
        if (signupError) throw signupError;
        if (!data.session) {
          setNotice("Check your email to verify your address before signing in.");
          setMode("login");
          return;
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }

      await router.invalidate();
      await navigate({ to: "/" });
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We could not complete that request. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSocialSignIn(provider: "google" | "lovable") {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      await router.invalidate();
      await navigate({ to: "/" });
    } catch (signInError) {
      setError(
        signInError instanceof Error
          ? signInError.message
          : "We could not sign you in. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "register" ? "Create your employer account" : mode === "forgot" ? "Reset your password" : "Welcome back";

  return (
    <main className="jc-auth-layout">
      <section className="jc-auth-story" aria-label="Job Care">
        <a className="jc-brand" href="/jobs" aria-label="Job Care job listings">
          <span className="jc-brand-mark"><BriefcaseBusiness aria-hidden="true" /></span>
          <span>Job<span className="jc-brand-accent">Care</span></span>
        </a>
        <div className="jc-auth-story-copy">
          <p className="jc-kicker">HIRING, MADE HUMAN</p>
          <h1>Good work starts with the right connection.</h1>
          <p>Manage openings, meet local candidates, and keep every application in one place.</p>
        </div>
        <a className="jc-auth-public-link" href="/jobs">Browse open jobs <span aria-hidden="true">↗</span></a>
      </section>

      <section className="jc-auth-panel-wrap">
        <div className="jc-auth-panel">
          <p className="jc-kicker">EMPLOYER PORTAL</p>
          <h2>{title}</h2>
          <p className="jc-auth-intro">
            {mode === "register"
              ? "Set up your profile to post jobs and manage applicants."
              : mode === "forgot"
                ? "We’ll send a secure link to your work email."
                : "Sign in to manage your job postings and candidates."}
          </p>

          <div className="jc-auth-switch" role="tablist" aria-label="Account options">
            <Button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              variant={mode === "login" ? "default" : "ghost"}
              onClick={() => { setMode("login"); setNotice(""); setError(""); }}
            >
              Sign in
            </Button>
            <Button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              variant={mode === "register" ? "default" : "ghost"}
              onClick={() => { setMode("register"); setNotice(""); setError(""); }}
            >
              Create account
            </Button>
          </div>

          {notice ? (
            <div className="jc-auth-notice" role="status">
              <MailCheck aria-hidden="true" />
              <p>{notice}</p>
            </div>
          ) : null}

          <form className="jc-form" onSubmit={handleSubmit}>
            {mode === "register" ? (
              <>
                <div className="jc-field">
                  <Label htmlFor="auth-full-name">Full name</Label>
                  <Input id="auth-full-name" name="full_name" autoComplete="name" maxLength={150} required />
                </div>
                <div className="jc-field">
                  <Label htmlFor="auth-company">Company or organization</Label>
                  <Input id="auth-company" name="company" autoComplete="organization" maxLength={200} />
                </div>
                <div className="jc-field">
                  <Label htmlFor="auth-phone">Contact number</Label>
                  <Input id="auth-phone" name="phone" type="tel" autoComplete="tel" maxLength={20} />
                </div>
              </>
            ) : null}
            <div className="jc-field">
              <Label htmlFor="auth-email">Work email</Label>
              <Input id="auth-email" name="email" type="email" autoComplete="email" required maxLength={254} />
            </div>
            {mode !== "forgot" ? (
              <div className="jc-field">
                <Label htmlFor="auth-password">Password</Label>
                <Input
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  minLength={8}
                  required
                />
              </div>
            ) : null}

            {error ? <p className="jc-form-error" role="alert">{error}</p> : null}
            <Button type="submit" className="jc-submit-button" disabled={busy}>
              {busy ? "Please wait…" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
            </Button>
          </form>

          {mode !== "forgot" ? (
            <div className="jc-social-signin">
              <div className="jc-social-divider"><span>Or continue with</span></div>
              <div className="jc-social-buttons">
                <Button type="button" variant="outline" disabled={busy} onClick={() => void handleSocialSignIn("google")}>
                  <span className="jc-google-mark" aria-hidden="true">G</span>Google
                </Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => void handleSocialSignIn("lovable")}>
                  <LovableMark />Lovable
                </Button>
              </div>
            </div>
          ) : null}

          <div className="jc-auth-footnote">
            {mode === "login" ? (
              <Button type="button" variant="link" className="jc-inline-link" onClick={() => { setMode("forgot"); setNotice(""); setError(""); }}>
                Forgot password?
              </Button>
            ) : mode === "forgot" ? (
              <Button type="button" variant="link" className="jc-inline-link" onClick={() => { setMode("login"); setNotice(""); setError(""); }}>
                Back to sign in
              </Button>
            ) : (
              <p>New accounts are verified by email before sign-in.</p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}