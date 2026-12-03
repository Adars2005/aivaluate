"use client";

import { friendlyAuthError } from "@/lib/auth/errors";
import { normalizeEmail, validateEmail } from "@/lib/auth/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { BrandLockup } from "@/components/brand/Brand";
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
    });
    setBusy(false);
    if (resetError) {
      setError(friendlyAuthError(resetError));
      return;
    }
    setSent(true);
  }

  return (
    <main className="app-surface flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card-soft w-full max-w-md rounded-[30px] p-8">
        <div className="mb-7">
          <BrandLockup subtitle="Password recovery" />
        </div>

        {sent ? (
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-green-50 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-semibold">Check your inbox</h2>
            <p className="mt-2 text-sm text-gray-600">
              If an account exists for <strong>{normalizeEmail(email)}</strong>, we sent a password
              reset link. It expires shortly, so use it soon.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-aivaluate-orange"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h2 className="text-lg font-semibold">Reset your password</h2>
            <p className="mt-1 text-sm text-gray-500">
              Enter the email you registered with. We&apos;ll send you a secure reset link.
            </p>
            <form onSubmit={submit} className="mt-6" noValidate>
              <label className="block text-sm font-medium" htmlFor="email">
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
                  className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-gray-400"
                />
              </div>
              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-2xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="mt-6 w-full rounded-full bg-aivaluate-charcoal py-3 text-sm font-semibold text-white disabled:bg-gray-300"
              >
                {busy ? "Sending reset link..." : "Send reset link"}
              </button>
            </form>
            <Link
              href="/login"
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-aivaluate-charcoal"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to sign in
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
