"use client";

import { LogoMark } from "@/components/brand/Brand";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/auth/errors";
import {
  normalizeEmail,
  validateEmail,
  validateSignUp,
  type FieldErrors,
} from "@/lib/auth/validation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  Zap,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type Mode = "signin" | "signup";

const inputClass =
  "w-full bg-transparent py-3 text-sm outline-none placeholder:text-gray-400";

function LoginForm() {
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "signin");
  const [displayName, setDisplayName] = useState("");
  const [school, setSchool] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(
    params.get("error") === "callback"
      ? "That confirmation or reset link is invalid or has expired. Sign in, or request a new link."
      : null,
  );
  const [notice, setNotice] = useState<string | null>(
    params.get("reset") === "1" ? "Password updated. Sign in with your new password." : null,
  );
  const [busy, setBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [canResend, setCanResend] = useState(params.get("error") === "callback");
  const [sent, setSent] = useState(false);

  const next = nextSafe(params.get("next"));

  useEffect(() => {
    const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
    if (!hash) return;

    const hashParams = new URLSearchParams(hash);
    const description = hashParams.get("error_description") ?? "";
    const code = (hashParams.get("error_code") ?? hashParams.get("error") ?? "").toLowerCase();
    if (!description && !code) return;

    const isExpired = /expir|otp/i.test(`${code} ${description}`);
    setMode("signin");
    setNotice(null);
    setCanResend(true);
    setError(
      isExpired
        ? "That email link has expired or was already used. Enter your email below and request a new confirmation link."
        : "That email link is invalid. Enter your email below and request a new one.",
    );
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
    setFieldErrors({});
    setPassword("");
    setConfirmPassword("");
    setSent(false);
    setCanResend(false);
  }

  function callbackUrl() {
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  }

  async function resendConfirmation() {
    const emailError = validateEmail(email);
    if (emailError) {
      setFieldErrors({ email: emailError });
      return;
    }
    setResendBusy(true);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: normalizeEmail(email),
      options: { emailRedirectTo: callbackUrl() },
    });
    setResendBusy(false);
    if (resendError) {
      setError(friendlyAuthError(resendError));
      return;
    }
    setNotice("A new confirmation email is on its way. Check your inbox and spam folder.");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setCanResend(false);

    if (mode === "signup") {
      const errors = validateSignUp({ displayName, email, password, confirmPassword });
      setFieldErrors(errors);
      if (Object.keys(errors).length > 0) return;

      setBusy(true);
      const supabase = createSupabaseBrowserClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizeEmail(email),
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            school: school.trim(),
          },
          emailRedirectTo: callbackUrl(),
        },
      });
      setBusy(false);

      if (signUpError) {
        setError(friendlyAuthError(signUpError));
        return;
      }
      if (!data.session) {
        setSent(true);
        return;
      }
      window.location.assign(next);
      return;
    }

    const emailError = validateEmail(email);
    const errors: FieldErrors = {};
    if (emailError) errors.email = emailError;
    if (!password) errors.password = "Enter your password.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    const supabase = createSupabaseBrowserClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: normalizeEmail(email),
      password,
    });
    setBusy(false);

    if (signInError) {
      setError(friendlyAuthError(signInError));
      setCanResend(signInError.message.toLowerCase().includes("email not confirmed"));
      return;
    }
    window.location.assign(next);
  }

  return (
    <main className="app-surface relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute -left-24 top-8 h-80 w-80 rounded-full bg-orange-300/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-indigo-300/20 blur-3xl" />
      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[34px] border border-white/70 bg-white shadow-[0_40px_120px_-40px_rgba(16,24,40,0.35)] lg:grid-cols-[1.02fr_1fr]">
        <section className="dark-mesh relative hidden flex-col justify-between p-10 text-white lg:flex">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/65">
              <Sparkles className="h-3.5 w-3.5 text-orange-300" />
              AI grading, human control
            </div>
            <h2 className="mt-8 text-[42px] font-extrabold leading-[1.02] tracking-[-0.055em]">
              Grade smarter.
              <br />
              <span className="brand-text">Not longer.</span>
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/55">
              Scan any marksheet, get evidence-backed marks, and keep the final call.
              One AI pass. Every result cached forever.
            </p>
            <div className="mt-9 space-y-3.5">
              {[
                { icon: Zap, title: "One AI call per evaluation", body: "Reopening a result costs zero tokens." },
                { icon: ShieldCheck, title: "Private by default", body: "Every teacher sees only their own records." },
                { icon: Sparkles, title: "Built for Indian classrooms", body: "Any page count, camera or PDF upload." },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06]">
                    <item.icon className="h-4 w-4 text-orange-300" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white/90">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/45">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-10 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-4">
            <div className="flex -space-x-2">
              {["A", "R", "S"].map((initial, index) => (
                <span
                  key={initial}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0b1020] text-[11px] font-bold text-white ${
                    index === 0 ? "bg-orange-500" : index === 1 ? "bg-indigo-500" : "bg-cyan-500"
                  }`}
                >
                  {initial}
                </span>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-white/55">
              <span className="font-semibold text-white/85">Teachers save hours</span> on every
              answer-sheet batch.
            </p>
          </div>
        </section>

        <section className="p-7 sm:p-10">
          <div className="mb-7 flex items-center gap-3">
            <LogoMark />
            <div>
              <h1 className="text-xl font-extrabold leading-tight tracking-[-0.04em]">aivaluate</h1>
              <p className="text-xs text-gray-500">AI answer-sheet intelligence</p>
            </div>
          </div>

        {sent ? (
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-green-50 text-green-600">
              <Mail className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-semibold">Confirm your email</h2>
            <p className="mt-2 text-sm text-gray-600">
              We sent a confirmation link to <strong>{normalizeEmail(email)}</strong>. Open it, then
              return here to sign in.
            </p>
            {notice && <p className="mt-3 text-sm text-aivaluate-green">{notice}</p>}
            {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-aivaluate-charcoal py-3 text-sm font-semibold text-white"
              >
                Go to sign in
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={resendBusy}
                onClick={resendConfirmation}
                className="w-full text-sm font-medium text-gray-500 hover:text-aivaluate-charcoal disabled:text-gray-300"
              >
                {resendBusy ? "Resending..." : "Resend confirmation email"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1 rounded-full bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={`rounded-full py-2 text-sm font-semibold transition ${
                  mode === "signin" ? "bg-white text-aivaluate-charcoal shadow-sm" : "text-gray-500"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`rounded-full py-2 text-sm font-semibold transition ${
                  mode === "signup" ? "bg-white text-aivaluate-charcoal shadow-sm" : "text-gray-500"
                }`}
              >
                Create account
              </button>
            </div>

            <h2 className="mt-6 text-lg font-semibold">
              {mode === "signin" ? "Welcome back" : "Create your teacher account"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {mode === "signin"
                ? "Sign in with the email and password you registered."
                : "Your evaluations and student records stay private to your account."}
            </p>

            <form onSubmit={submit} className="mt-5" noValidate>
              {mode === "signup" && (
                <>
                  <label className="block text-sm font-medium" htmlFor="displayName">
                    Full name
                  </label>
                  <div className="mt-2 flex items-center gap-2 rounded-2xl border border-gray-200 px-3 focus-within:border-aivaluate-orange">
                    <User className="h-4 w-4 shrink-0 text-gray-400" />
                    <input
                      id="displayName"
                      type="text"
                      required
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Asha Rao"
                      className={inputClass}
                      aria-invalid={Boolean(fieldErrors.displayName)}
                    />
                  </div>
                  {fieldErrors.displayName && (
                    <p className="mt-1 text-xs text-red-500">{fieldErrors.displayName}</p>
                  )}

                  <label className="mt-4 block text-sm font-medium" htmlFor="school">
                    School <span className="font-normal text-gray-400">(optional)</span>
                  </label>
                  <div className="mt-2 flex items-center gap-2 rounded-2xl border border-gray-200 px-3 focus-within:border-aivaluate-orange">
                    <Building2 className="h-4 w-4 shrink-0 text-gray-400" />
                    <input
                      id="school"
                      type="text"
                      autoComplete="organization"
                      value={school}
                      onChange={(e) => setSchool(e.target.value)}
                      placeholder="Delhi Public School"
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              <label className="mt-4 block text-sm font-medium" htmlFor="email">
                Email address
              </label>
              <div className="mt-2 flex items-center gap-2 rounded-2xl border border-gray-200 px-3 focus-within:border-aivaluate-orange">
                <Mail className="h-4 w-4 shrink-0 text-gray-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teacher@school.edu"
                  className={inputClass}
                  aria-invalid={Boolean(fieldErrors.email)}
                />
              </div>
              {fieldErrors.email && <p className="mt-1 text-xs text-red-500">{fieldErrors.email}</p>}

              <label className="mt-4 block text-sm font-medium" htmlFor="password">
                Password
              </label>
              <div className="mt-2 flex items-center gap-2 rounded-2xl border border-gray-200 px-3 focus-within:border-aivaluate-orange">
                <Lock className="h-4 w-4 shrink-0 text-gray-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signin" ? "Your password" : "At least 8 characters"}
                  className={inputClass}
                  aria-invalid={Boolean(fieldErrors.password)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="shrink-0 text-gray-400 hover:text-gray-600"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs text-red-500">{fieldErrors.password}</p>
              )}
              {mode === "signup" && !fieldErrors.password && (
                <p className="mt-1 text-xs text-gray-400">
                  8+ characters with at least one letter and one number.
                </p>
              )}

              {mode === "signup" && (
                <>
                  <label className="mt-4 block text-sm font-medium" htmlFor="confirmPassword">
                    Confirm password
                  </label>
                  <div className="mt-2 flex items-center gap-2 rounded-2xl border border-gray-200 px-3 focus-within:border-aivaluate-orange">
                    <Lock className="h-4 w-4 shrink-0 text-gray-400" />
                    <input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className={inputClass}
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    />
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-500">{fieldErrors.confirmPassword}</p>
                  )}
                </>
              )}

              {mode === "signin" && (
                <div className="mt-2 flex items-center justify-end gap-4">
                  {!canResend && (
                    <button
                      type="button"
                      disabled={resendBusy}
                      onClick={resendConfirmation}
                      className="text-xs font-medium text-gray-500 hover:text-aivaluate-charcoal disabled:text-gray-300"
                    >
                      {resendBusy ? "Sending..." : "Resend confirmation"}
                    </button>
                  )}
                  <a href="/forgot-password" className="text-xs font-medium text-aivaluate-orange">
                    Forgot password?
                  </a>
                </div>
              )}

              {notice && (
                <div className="mt-4 flex items-start gap-2 rounded-2xl bg-green-50 px-3 py-2.5 text-sm text-green-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}
              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-2xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {canResend && (
                <button
                  type="button"
                  disabled={resendBusy}
                  onClick={resendConfirmation}
                  className="mt-2 text-xs font-semibold text-aivaluate-orange disabled:text-gray-300"
                >
                  {resendBusy ? "Resending..." : "Resend confirmation email"}
                </button>
              )}

              <button
                type="submit"
                disabled={busy}
                className="brand-gradient glow-orange mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:bg-gray-300 disabled:bg-none"
              >
                {busy
                  ? mode === "signin"
                    ? "Signing in..."
                    : "Creating account..."
                  : mode === "signin"
                    ? "Sign in"
                    : "Create account"}
                {!busy && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-gray-400">
              Every account is isolated. Only you can see your evaluations and uploaded pages.
            </p>
          </>
        )}
        </section>
      </div>
    </main>
  );
}

function nextSafe(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-aivaluate-bg text-sm text-gray-500">
          Loading...
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
