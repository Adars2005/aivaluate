"use client";

import { friendlyAuthError } from "@/lib/auth/errors";
import { validatePassword } from "@/lib/auth/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { BrandLockup } from "@/components/brand/Brand";
import { AlertCircle, Eye, EyeOff, Lock } from "lucide-react";
import { useState } from "react";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    const supabase = createSupabaseBrowserClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setBusy(false);
      setError(friendlyAuthError(updateError));
      return;
    }
    await supabase.auth.signOut();
    window.location.assign("/login?reset=1");
  }

  return (
    <main className="app-surface flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card-soft w-full max-w-md rounded-[30px] p-8">
        <div className="mb-7">
          <BrandLockup subtitle="Account security" />
        </div>

        <h2 className="text-lg font-semibold">Choose a new password</h2>
        <p className="mt-1 text-sm text-gray-500">
          After saving, you&apos;ll sign in again with your new password.
        </p>

        <form onSubmit={submit} className="mt-6" noValidate>
          <label className="block text-sm font-medium" htmlFor="password">
            New password
          </label>
          <div className="mt-2 flex items-center gap-2 rounded-2xl border border-gray-200 px-3 focus-within:border-aivaluate-orange">
            <Lock className="h-4 w-4 shrink-0 text-gray-400" />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-gray-400"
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
          <p className="mt-1 text-xs text-gray-400">
            8+ characters with at least one letter and one number.
          </p>

          <label className="mt-4 block text-sm font-medium" htmlFor="confirmPassword">
            Confirm new password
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
            {busy ? "Saving..." : "Save new password"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-gray-400">
          Link expired?{" "}
          <a href="/forgot-password" className="font-medium text-aivaluate-orange">
            Request a new reset email
          </a>
        </p>
      </div>
    </main>
  );
}
