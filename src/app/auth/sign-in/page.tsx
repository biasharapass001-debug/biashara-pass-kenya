"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

const allowedDestinations = new Set(["/account", "/business/dashboard", "/staff/access"]);

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signIn.email({ email: email.trim(), password });
      if (result.error) throw new Error(result.error.message || "Unable to sign in");

      const requested = new URLSearchParams(window.location.search).get("next") || "/account";
      const destination = allowedDestinations.has(requested) ? requested : "/account";
      window.location.assign(destination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link>
        <span className="eyebrow green">WELCOME BACK</span>
        <h1>Sign in</h1>
        <p>Use one account to access your customer or business-owner workspace.</p>
        <label>Email address
          <input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        <label>Password
          <input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} />
        </label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="primary-btn" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <small>New to Biashara Pass? <Link href="/auth/sign-up">Create a customer account</Link></small>
        <small>Business owner? <Link href="/business/register">Register your shop</Link></small>
        <small><Link href="/business/login">Business owner sign in</Link> · <Link href="/">Back to marketplace</Link></small>
      </form>
    </main>
  );
}
