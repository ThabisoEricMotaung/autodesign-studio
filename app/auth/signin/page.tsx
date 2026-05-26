"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  signIn as authSignIn,
  signUp as authSignUp,
  requestPasswordReset,
} from "@/lib/auth";

type View = "signin" | "signup" | "forgot" | "reset-sent";

const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
    </svg>
  );
}

function PasswordInput({
  id, label, value, onChange, placeholder,
  show, onToggle, error, hint,
}: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; show: boolean; onToggle: () => void;
  error?: string; hint?: string;
}) {
  const base = "w-full rounded-3xl border bg-white/10 px-4 py-3 pr-11 text-white placeholder:text-slate-400 outline-none transition focus:ring-2 ";
  const ring = error
    ? base + "border-rose-400/60 focus:border-rose-400/80 focus:ring-rose-400/20"
    : base + "border-white/15 focus:border-cyan-300/50 focus:ring-cyan-300/20";
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-200 mb-2">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? "••••••••"}
          className={ring}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
          aria-label={show ? "Hide password" : "Show password"}
        >
          <EyeIcon open={show} />
        </button>
      </div>
      {error
        ? <p className="mt-1.5 text-xs text-rose-400">{error}</p>
        : hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null
      }
    </div>
  );
}

export default function SignIn() {
  const [view, setView] = useState<View>("signin");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPw, setSignupPw] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState("");

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const errs: Record<string, string> = {};
    if (!isValidEmail(email)) errs.email    = "Please enter a valid email address.";
    if (!password)            errs.password = "Password is required.";
    if (Object.keys(errs).length) { setErrors(errs); return; }
    try {
      await authSignIn(email, password);
      router.push("/dashboard");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Sign in failed. Please try again.");
    }
  };
  const handleResetRequest = async (e: FormEvent) => {
    e.preventDefault();
    await requestPasswordReset(resetEmail);
    setView("reset-sent");
  };
  const clearError = (k: string) => setErrors((prev) => ({ ...prev, [k]: "" }));
  const handleSignUp = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const errs: Record<string, string> = {};
    if (!signupName.trim())         errs.name     = "Full name is required.";
    if (!isValidEmail(signupEmail)) errs.email    = "Please enter a valid email address.";
    if (signupPw.length < 8)        errs.password = "Password must be at least 8 characters.";
    if (signupPw !== signupConfirm) errs.confirm  = "Passwords do not match.";
    if (Object.keys(errs).length) { setErrors(errs); return; }
    try {
      await authSignUp(signupName.trim(), signupEmail, signupPw);
      router.push("/dashboard");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Account creation failed. Please try again.");
    }
  };
  const goTo = (v: View) => { setErrors({}); setAuthError(""); setView(v); };

  const inputCls    = "w-full rounded-3xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20";
  const inputErrCls = "w-full rounded-3xl border border-rose-400/60 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-rose-400/80 focus:ring-2 focus:ring-rose-400/20";
  const btnCls      = "w-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-5 py-3 text-base font-semibold text-white shadow-[0_22px_60px_rgba(56,189,248,0.22)] transition hover:scale-[1.01] active:scale-[0.99]";

  const backArrow = (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
    </svg>
  );

  return (
    <>
      <style>{"@keyframes auth-enter{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}.auth-view{animation:auth-enter .22s ease-out both}"}</style>

      <div className="min-h-screen relative overflow-hidden gradient-bg flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="pointer-events-none absolute left-8 top-10 h-56 w-56 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="pointer-events-none absolute right-8 bottom-10 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl" />

        <div className="relative w-full max-w-md rounded-[2rem] border border-white/10 bg-slate-950/60 p-6 sm:p-10 shadow-[0_40px_120px_rgba(15,23,42,0.35)] backdrop-blur-3xl">

          {view === "signin" && (
            <div className="auth-view">
              <div className="mb-8 text-center">
                <p className="text-sm uppercase tracking-[0.3em] text-cyan-300/80">Welcome back</p>
                <h1 className="mt-4 text-3xl font-semibold text-white">Sign in to AutoDesign Studio</h1>
              </div>
              {authError && (
                <div className="mb-5 rounded-2xl border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-sm text-rose-300">{authError}</div>
              )}
              <form onSubmit={handleSignIn} className="space-y-5">
                <div>
                  <label htmlFor="si-email" className="block text-sm font-medium text-slate-200 mb-2">Email</label>
                  <input id="si-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} required />
                </div>
                <PasswordInput id="si-password" label="Password" value={password} onChange={setPassword} show={showPw} onToggle={() => setShowPw((v) => !v)} />
                <div className="flex justify-end -mt-1">
                  <button type="button" onClick={() => { setResetEmail(email); goTo("forgot"); }} className="text-sm text-cyan-300/70 hover:text-cyan-300 transition-colors underline-offset-4 hover:underline">
                    Forgot password?
                  </button>
                </div>
                <button type="submit" className={btnCls}>Sign In</button>
              </form>
              <p className="mt-6 text-center text-sm text-slate-400">
                Don&apos;t have an account?{" "}
                <button type="button" onClick={() => goTo("signup")} className="font-medium text-cyan-300 hover:text-cyan-200 transition-colors underline-offset-4 hover:underline">
                  Create Your Studio
                </button>
              </p>
            </div>
          )}

          {view === "signup" && (
            <div className="auth-view">
              <div className="mb-7 text-center">
                <p className="text-sm uppercase tracking-[0.3em] text-violet-300/80">New account</p>
                <h1 className="mt-4 text-3xl font-semibold text-white">Create Your Studio</h1>
                <p className="mt-3 text-sm leading-6 text-slate-300">Your premium design workspace, starting now.</p>
              </div>
              {authError && (
                <div className="mb-5 rounded-2xl border border-rose-400/20 bg-rose-400/5 px-4 py-3 text-sm text-rose-300">{authError}</div>
              )}
              <form onSubmit={handleSignUp} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="su-name" className="block text-sm font-medium text-slate-200 mb-2">Full name</label>
                  <input id="su-name" type="text" value={signupName} onChange={(e) => { setSignupName(e.target.value); clearError("name"); }} placeholder="Alex Johnson" autoFocus className={errors.name ? inputErrCls : inputCls} />
                  {errors.name && <p className="mt-1.5 text-xs text-rose-400">{errors.name}</p>}
                </div>
                <div>
                  <label htmlFor="su-email" className="block text-sm font-medium text-slate-200 mb-2">Email</label>
                  <input id="su-email" type="email" value={signupEmail} onChange={(e) => { setSignupEmail(e.target.value); clearError("email"); }} placeholder="you@example.com" className={errors.email ? inputErrCls : inputCls} />
                  {errors.email && <p className="mt-1.5 text-xs text-rose-400">{errors.email}</p>}
                </div>
                <PasswordInput id="su-password" label="Password" value={signupPw} onChange={(v) => { setSignupPw(v); clearError("password"); clearError("confirm"); }} show={showSignupPw} onToggle={() => setShowSignupPw((v) => !v)} error={errors.password} hint="At least 8 characters" />
                <PasswordInput id="su-confirm" label="Confirm password" value={signupConfirm} placeholder="Re-enter your password" onChange={(v) => { setSignupConfirm(v); clearError("confirm"); }} show={showConfirm} onToggle={() => setShowConfirm((v) => !v)} error={errors.confirm} />
                <div className="pt-1"><button type="submit" className={btnCls}>Create Account</button></div>
              </form>
              <p className="mt-6 text-center text-sm text-slate-400">
                Already have an account?{" "}
                <button type="button" onClick={() => goTo("signin")} className="font-medium text-cyan-300 hover:text-cyan-200 transition-colors underline-offset-4 hover:underline">Sign In</button>
              </p>
            </div>
          )}

          {view === "forgot" && (
            <div className="auth-view">
              <div className="mb-8 text-center">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-cyan-400/10 ring-1 ring-cyan-400/30">
                  <svg className="h-6 w-6 text-cyan-300" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V7.5a4.5 4.5 0 10-9 0v3M5.25 10.5h13.5a.75.75 0 01.75.75v8.25a.75.75 0 01-.75.75H5.25a.75.75 0 01-.75-.75V11.25a.75.75 0 01.75-.75z" />
                  </svg>
                </div>
                <p className="text-sm uppercase tracking-[0.3em] text-cyan-300/80">Account recovery</p>
                <h1 className="mt-4 text-2xl font-semibold text-white">Reset your password</h1>
                <p className="mt-3 text-sm leading-6 text-slate-300">Enter the email associated with your account and we&apos;ll send a reset link.</p>
              </div>
              <form onSubmit={handleResetRequest} className="space-y-5">
                <div>
                  <label htmlFor="fp-email" className="block text-sm font-medium text-slate-200 mb-2">Email address</label>
                  <input id="fp-email" type="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder="you@example.com" autoFocus className={inputCls} required />
                </div>
                <button type="submit" className={btnCls}>Send Reset Link</button>
              </form>
              <button type="button" onClick={() => goTo("signin")} className="mt-6 flex w-full items-center justify-center gap-1.5 text-sm text-slate-400 hover:text-slate-200 transition-colors">
                {backArrow} Back to sign in
              </button>
            </div>
          )}

          {view === "reset-sent" && (
            <div className="auth-view flex flex-col items-center text-center">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/10 ring-1 ring-emerald-400/30">
                <svg className="h-7 w-7 text-emerald-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              </div>
              <p className="text-sm uppercase tracking-[0.3em] text-cyan-300/80">Check your inbox</p>
              <h1 className="mt-4 text-2xl font-semibold text-white">Link sent</h1>
              <p className="mt-4 text-sm leading-7 text-slate-300">
                If an account exists for{" "}<span className="font-medium text-white">{resetEmail}</span>, a password reset link has been sent. Check your spam folder if you don&apos;t see it within a few minutes.
              </p>
              <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs leading-5 text-amber-300/80">Demo mode &ndash; no email was actually sent. Connect an auth provider to enable real password resets.</p>
              <button type="button" onClick={() => goTo("signin")} className="mt-8 flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-200 transition-colors">
                {backArrow} Back to sign in
              </button>
            </div>
          )}

        </div>
      </div>
    </>
  );
}
