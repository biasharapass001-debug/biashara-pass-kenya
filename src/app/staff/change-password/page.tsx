"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export default function StaffChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const changed = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
      if (changed.error) throw new Error(changed.error.message || "Could not update your password.");
      const response = await fetch("/api/staff/complete-password-setup", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not complete password setup.");
      router.replace("/staff/access");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link>
        <span className="eyebrow green">SECURE YOUR STAFF ACCOUNT</span>
        <h1>Create your new password</h1>
        <p>This is your first sign-in. Replace the temporary password provided by the administrator with a private password only you know.</p>
        <label>Temporary password
          <input type="password" required autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} />
        </label>
        <label>New password
          <input type="password" required minLength={8} autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} />
        </label>
        <label>Confirm new password
          <input type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} />
        </label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="primary-btn" disabled={busy}>{busy ? "Updating password…" : "Save new password"}</button>
        <small>Your new password is private. The administrator will not be shown it.</small>
      </form>
    </main>
  );
}
