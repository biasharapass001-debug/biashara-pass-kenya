import Link from "next/link";
import { redirect } from "next/navigation";
import AgentWorkspace from "@/components/AgentWorkspace";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AgentPortalPage() {
  const user = await currentUser();
  if (!user) redirect("/staff/login");
  if (user.must_change_password) redirect("/staff/change-password");
  if (user.roles.includes("admin")) redirect("/staff/admin");
  if (!user.roles.includes("agent")) redirect("/staff/login?error=staff-access-required");

  return (
    <main className="auth-page" style={{ display: "block", minHeight: "100vh", padding: "32px 20px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 28 }}>
          <div><Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link><p className="eyebrow green">FIELD AGENT PORTAL</p></div>
          <Link href="/staff/access" className="outline-btn">Staff portal</Link>
        </header>
        <div className="page-heading"><span className="eyebrow green">AGENT WORKSPACE</span><h1>Agent dashboard</h1><p>Register physical businesses, capture their locations and track your submissions.</p></div>
        <AgentWorkspace />
      </div>
    </main>
  );
}
