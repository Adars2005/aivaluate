"use client";

import { AppShell } from "@/components/layout/AppShell";
import { friendlyAuthError } from "@/lib/auth/errors";
import { validatePassword } from "@/lib/auth/validation";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";

export default function SettingsPage() {
  const { user } = useCurrentUser();
  const [displayName, setDisplayName] = useState("");
  const [school, setSchool] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setSchool(user.school);
    }
  }, [user]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, school }),
    });
    setMessage(res.ok ? "Saved." : "Could not save. Please try again.");
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordMessage(null);
    setPasswordError(null);

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      setPasswordError(passwordError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setPasswordBusy(true);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordBusy(false);
    if (error) {
      setPasswordError(friendlyAuthError(error));
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    setPasswordMessage("Password updated. Use it the next time you sign in.");
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl px-2 py-6">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">This profile appears in the sidebar. Your evaluations stay private to your account.</p>
        <form onSubmit={save} className="mt-6 space-y-4 rounded-[28px] bg-white p-6 shadow-sm">
          <div>
            <label htmlFor="email" className="block text-sm font-medium">Email</label>
            <input id="email" value={user?.email ?? ""} readOnly className="mt-2 w-full rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-600 outline-none" />
          </div>
          <div>
            <label htmlFor="displayName" className="block text-sm font-medium">Display name</label>
            <input id="displayName" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-aivaluate-orange" />
          </div>
          <div>
            <label htmlFor="school" className="block text-sm font-medium">School</label>
            <input id="school" value={school} onChange={(e) => setSchool(e.target.value)} placeholder="Your school name" className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-aivaluate-orange" />
          </div>
          {message && <p className="text-sm text-aivaluate-green">{message}</p>}
          <button type="submit" className="rounded-full bg-aivaluate-charcoal px-6 py-2.5 text-sm font-semibold text-white">Save changes</button>
        </form>

        <form onSubmit={changePassword} className="mt-6 space-y-4 rounded-[28px] bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-semibold">Change password</h2>
            <p className="mt-1 text-sm text-gray-500">
              Use at least 8 characters with one letter and one number.
            </p>
          </div>
          <div>
            <label htmlFor="newPassword" className="block text-sm font-medium">New password</label>
            <input
              id="newPassword"
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-aivaluate-orange"
            />
          </div>
          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium">Confirm new password</label>
            <input
              id="confirmPassword"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-2 w-full rounded-2xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-aivaluate-orange"
            />
          </div>
          {passwordError && <p className="text-sm text-red-500">{passwordError}</p>}
          {passwordMessage && <p className="text-sm text-aivaluate-green">{passwordMessage}</p>}
          <button
            type="submit"
            disabled={passwordBusy}
            className="rounded-full bg-aivaluate-charcoal px-6 py-2.5 text-sm font-semibold text-white disabled:bg-gray-300"
          >
            {passwordBusy ? "Updating..." : "Update password"}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
