"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signIn.email({ email, password });
      if (result.error) throw new Error(result.error.message || "Unable to sign in");
      router.replace("/staff/access");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Staff sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link>
        <span className="eyebrow green">RESTRICTED STAFF ACCESS</span>
        <h1>Agent &amp; Admin login</h1>
        <p>Agents and administrators use this same secure sign-in page. Your account role determines which portal opens.</p>
        <label>Email address
          <input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        <label>Password
          <input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} />
        </label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="primary-btn" disabled={busy}>{busy ? "Checking account…" : "Sign in to staff portal"}</button>
        <small>Access is only available to accounts approved as an agent or assigned the Super Admin role.</small>
        <small><Link href="/auth/sign-in">Business owner sign in</Link> · <Link href="/">Back to Biashara Pass</Link></small>
      </form>
    </main>
  );
}
