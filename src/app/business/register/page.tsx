"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export default function BusinessRegisterPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [existingAccount, setExistingAccount] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [county, setCounty] = useState("");
  const [town, setTown] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    authClient.getSession()
      .then(({ data }) => {
        if (!active || !data?.user) return;
        setExistingAccount(true);
        setOwnerName(data.user.name || "");
        setEmail(data.user.email || "");
      })
      .catch(() => {
        // A signed-out visitor can still register a new account below.
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => { active = false; };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const session = await authClient.getSession();
      if (!session.data?.user) {
        const created = await authClient.signUp.email({
          name: ownerName.trim(),
          email: email.trim(),
          password,
        });
        if (created.error) {
          const message = created.error.message || "Unable to create your account.";
          if (/already|exist|registered|duplicate/i.test(message)) {
            throw new Error("An account with this email already exists. Sign in first, then return here to register your shop.");
          }
          throw new Error(message);
        }

        const afterSignUp = await authClient.getSession();
        if (!afterSignUp.data?.user) {
          const signedIn = await authClient.signIn.email({ email: email.trim(), password });
          if (signedIn.error) {
            throw new Error("Your account was created, but sign-in did not complete. Sign in with your new account and then register your shop.");
          }
        }
      }

      const response = await fetch("/api/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: businessName.trim(),
          phone: phone.trim(),
          county: county.trim(),
          town: town.trim(),
          address: address.trim(),
          description: description.trim(),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Business registration failed.");

      router.replace("/business/dashboard?registered=1");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page" style={{ padding: "28px 16px" }}>
      <form className="auth-card" style={{ width: "min(720px, 100%)" }} onSubmit={submit}>
        <Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link>
        <span className="eyebrow green">BUSINESS OWNER REGISTRATION</span>
        <h1>Register your business</h1>
        <p>Create your owner login and submit your physical shop for verification. Your details will appear in the admin review workspace.</p>

        {!existingAccount && (
          <>
            <h3 style={{ margin: "8px 0 0" }}>1. Your owner account</h3>
            <label>Owner full name
              <input required autoComplete="name" maxLength={120} value={ownerName} onChange={event => setOwnerName(event.target.value)} />
            </label>
            <label>Email address
              <input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} />
            </label>
            <label>Password (at least 8 characters)
              <input type="password" minLength={8} required autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} />
            </label>
          </>
        )}
        {existingAccount && (
          <div className="notice">
            Signed in as <b>{ownerName || email}</b>. This business will be connected to your existing Biashara Pass account.
          </div>
        )}

        <h3 style={{ margin: "12px 0 0" }}>{existingAccount ? "Business details" : "2. Business details"}</h3>
        <label>Business / shop name
          <input required maxLength={120} value={businessName} onChange={event => setBusinessName(event.target.value)} />
        </label>
        <label>Business contact phone
          <input required type="tel" autoComplete="tel" maxLength={30} placeholder="+254 7XX XXX XXX" value={phone} onChange={event => setPhone(event.target.value)} />
        </label>
        <div className="form-grid">
          <label>County
            <input required maxLength={80} placeholder="e.g. Nakuru" value={county} onChange={event => setCounty(event.target.value)} />
          </label>
          <label>Town
            <input required maxLength={100} placeholder="e.g. Gilgil" value={town} onChange={event => setTown(event.target.value)} />
          </label>
        </div>
        <label>Street, building or landmark
          <input maxLength={300} value={address} onChange={event => setAddress(event.target.value)} />
        </label>
        <label>About your business
          <textarea rows={4} maxLength={3000} value={description} onChange={event => setDescription(event.target.value)} />
        </label>
        <div className="notice">
          After submission, your shop will be marked <b>Pending verification</b>. The admin can see the owner, contact details and business information, and an authorised field agent can verify the physical shop. Product listings remain subject to shop verification.
        </div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="primary-btn" disabled={busy || checkingSession}>
          {checkingSession ? "Checking account…" : busy ? "Submitting registration…" : existingAccount ? "Submit business registration" : "Create account and register business"}
        </button>
        <small>Already have an account? <Link href="/business/login">Business owner sign in</Link></small>
        <small>Need a regular customer account? <Link href="/auth/sign-up">Create customer account</Link></small>
        <small><Link href="/">Back to marketplace</Link></small>
      </form>
    </main>
  );
}
