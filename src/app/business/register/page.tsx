"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

export default function BusinessRegisterPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [campaignActive, setCampaignActive] = useState(false);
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
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [locationError, setLocationError] = useState("");
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { setCampaignActive(Date.now() <= new Date("2026-12-10T23:59:59+03:00").getTime()); }, []);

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

  function useCurrentLocation() {
    if (!navigator.geolocation) { setLocationError("Your browser does not support location. Enter coordinates manually."); return; }
    setLocating(true); setLocationError("");
    navigator.geolocation.getCurrentPosition(position => {
      setLatitude(position.coords.latitude.toFixed(6));
      setLongitude(position.coords.longitude.toFixed(6));
      setLocating(false);
    }, error => {
      setLocationError(error.code === 1 ? "Location permission was denied. Allow location access or enter coordinates manually." : "Could not get your location. Try again or enter coordinates manually.");
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }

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
          latitude: latitude === "" ? null : Number(latitude),
          longitude: longitude === "" ? null : Number(longitude),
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
        {campaignActive&&<div className="bp-trial-inline"><b>🎉 FREE REGISTRATION + FREE TRIAL</b><span>For new business registrations until 10 December 2026 at 11:59 PM Kenya time.</span><small>Subject to business verification, approval and platform rules.</small></div>}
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
        <section style={{ border: "1px solid #dce5dd", borderRadius: 14, padding: 16, display: "grid", gap: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>Pin your business location</h3>
            <p style={{ margin: "6px 0 0", color: "#65736a", fontSize: 13 }}>Allow location access while you are at the shop, or enter its map coordinates. The pin helps customers find the physical business.</p>
          </div>
          <button type="button" className="outline-btn" onClick={useCurrentLocation} disabled={locating}>{locating ? "Getting location…" : "Use my current location"}</button>
          <div className="form-grid">
            <label>Latitude<input type="number" step="any" min="-90" max="90" required value={latitude} onChange={event => setLatitude(event.target.value)} placeholder="-0.3031" /></label>
            <label>Longitude<input type="number" step="any" min="-180" max="180" required value={longitude} onChange={event => setLongitude(event.target.value)} placeholder="36.0800" /></label>
          </div>
          {latitude !== "" && longitude !== "" && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude)) && Math.abs(Number(latitude)) <= 90 && Math.abs(Number(longitude)) <= 180 ? (
            <div>
              <iframe title="Business location pin preview" width="100%" height="260" style={{ border: 0, borderRadius: 10 }} loading="lazy" src={"https://www.openstreetmap.org/export/embed.html?bbox=" + (Number(longitude)-0.006) + "%2C" + (Number(latitude)-0.004) + "%2C" + (Number(longitude)+0.006) + "%2C" + (Number(latitude)+0.004) + "&layer=mapnik&marker=" + latitude + "%2C" + longitude} />
              <a href={"https://www.openstreetmap.org/?mlat=" + latitude + "&mlon=" + longitude + "#map=17/" + latitude + "/" + longitude} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>View or refine this pin on OpenStreetMap</a>
            </div>
          ) : <p style={{ margin: 0, fontSize: 12, color: "#8a5b27" }}>A business location pin is required to submit registration.</p>}
          {locationError && <div className="auth-error" role="alert">{locationError}</div>}
        </section>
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
