import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import BusinessDashboard from "@/components/BusinessDashboard";

export const dynamic = "force-dynamic";

export default async function BusinessDashboardPage() {
  const user = await currentUser();
  if (!user) redirect("/auth/sign-in?next=%2Fbusiness%2Fdashboard");
  if (user.status !== "active") redirect("/auth/sign-in?error=account-disabled");
  if (user.must_change_password) redirect("/business/change-password");
  if (user.roles.includes("admin")) redirect("/staff/admin");
  if (user.roles.includes("agent")) redirect("/staff/agent");

  return <BusinessDashboard ownerName={user.full_name} ownerEmail={user.email || ""} />;
}
