import Link from "next/link";
import { redirect } from "next/navigation";
import AgentWorkspace from "@/components/AgentWorkspace";
import StaffLogoutButton from "@/components/StaffLogoutButton";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AgentPortalPage() {
  const user = await currentUser();
  if (!user) redirect("/staff/login");
  if (user.must_change_password) redirect("/staff/change-password");
  if (user.roles.includes("admin")) redirect("/staff/admin");
  if (!user.roles.includes("agent")) redirect("/staff/login?error=staff-access-required");
  const agent = await db.query("SELECT status FROM agents WHERE user_id=$1 LIMIT 1", [user.id]);
  if (!agent.rowCount || agent.rows[0].status !== "approved") {
    const status = agent.rows[0]?.status || "not registered";
    return (
      <main className="auth-page" style={{ display: "grid", placeItems: "center", minHeight: "100vh", padding: 24 }}>
        <section className="auth-card" style={{ width: "min(100%, 520px)" }}>
          <Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link>
          <span className="eyebrow green">FIELD AGENT ACCOUNT</span>
          <h1>Awaiting administrator approval</h1>
          <p>Your password is set up, but your field agent account is currently <strong>{status}</strong>. You can access the agent dashboard after an administrator approves your account.</p>
          <p>Please contact the Biashara Pass administrator if you need an update.</p>
          <div style={{display:"flex",gap:10,flexWrap:"wrap"}}><Link href="/staff/login" className="outline-btn">Return to staff login</Link><StaffLogoutButton /></div>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page" style={{ display: "block", minHeight: "100vh", padding: "32px 20px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 28 }}>
          <div><Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link><p className="eyebrow green">FIELD AGENT PORTAL</p></div>
          <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}><Link href="/staff/access" className="outline-btn">Staff portal</Link><StaffLogoutButton /></div>
        </header>
        <div className="page-heading"><span className="eyebrow green">AGENT WORKSPACE</span><h1>Agent dashboard</h1><p>Register physical businesses, capture their locations and track your submissions.</p></div>
        <AgentWorkspace />
      </div>
    </main>
  );
}
