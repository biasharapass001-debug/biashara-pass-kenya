"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function SignUpPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (result.error) throw new Error(result.error.message || "Unable to create account");
      window.location.assign("/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link>
        <span className="eyebrow green">JOIN THE MARKETPLACE</span>
        <h1>Create your account</h1>
        <p>Discover local shops, save products and chat directly with businesses.</p>
        <label>Full name
          <input required autoComplete="name" maxLength={120} value={name} onChange={event => setName(event.target.value)} />
        </label>
        <label>Email address
          <input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        <label>Password
          <input type="password" minLength={8} required autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} />
        </label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="primary-btn" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
        <small>Already registered? <Link href="/auth/sign-in">Sign in</Link></small>
        <small>Have a shop? <Link href="/business/register">Create a business-owner account</Link></small>
      </form>
    </main>
  );
}
