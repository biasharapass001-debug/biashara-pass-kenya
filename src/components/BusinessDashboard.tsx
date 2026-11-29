"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import VendorWorkspace from "@/components/VendorWorkspace";

export default function BusinessDashboard({ ownerName, ownerEmail }: { ownerName: string; ownerEmail: string }) {
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error(result.error.message || "Could not sign out");
      window.location.assign("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign out. Please try again.");
      setSigningOut(false);
    }
  }

  return (
    <main className="auth-page" style={{ display: "block", minHeight: "100vh", padding: "28px 20px" }}>
      <div style={{ maxWidth: 1180, margin: "0 auto" }}>
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 28 }}>
          <div>
            <Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link>
            <p className="eyebrow green" style={{ margin: "8px 0 0" }}>BUSINESS OWNER WORKSPACE</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, color: "#65736a" }}>{ownerName || ownerEmail}</span>
            <Link href="/" className="outline-btn">Marketplace</Link>
            <button className="outline-btn" onClick={signOut} disabled={signingOut}>
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>
        <div className="page-heading">
          <span className="eyebrow green">YOUR BUSINESS ON BIASHARA PASS</span>
          <h1>Business dashboard</h1>
          <p>Register your physical shop, manage products and follow your verification status. Your account is also visible to platform administrators.</p>
        </div>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <VendorWorkspace />
      </div>
    </main>
  );
}
