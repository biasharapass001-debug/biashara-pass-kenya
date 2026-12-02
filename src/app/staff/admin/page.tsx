import Link from "next/link";
import { redirect } from "next/navigation";
import AdminWorkspace from "@/components/AdminWorkspace";
import StaffLogoutButton from "@/components/StaffLogoutButton";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const user = await currentUser();
  if (!user) redirect("/staff/login");
  if (user.must_change_password) redirect("/staff/change-password");
  if (!user.roles.includes("admin")) redirect("/staff/access");

  return (
    <main className="auth-page" style={{ display: "block", minHeight: "100vh", padding: "32px 20px" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 28 }}>
          <div><Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link><p className="eyebrow green">ADMINISTRATION</p></div>
          <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}><Link href="/staff/access" className="outline-btn">Staff portal</Link><StaffLogoutButton /></div>
        </header>
        <div className="page-heading"><span className="eyebrow green">PLATFORM CONTROL CENTRE</span><h1>Admin dashboard</h1><p>Manage business verification, agents and platform operations.</p></div>
        <AdminWorkspace />
      </div>
    </main>
  );
}
