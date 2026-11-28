import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function StaffAccessPage() {
  const user = await currentUser();
  if (!user) redirect("/staff/login");

  if (user.roles.includes("super_admin")) redirect("/staff/admin");
  if (user.roles.includes("agent")) redirect("/staff/agent");

  redirect("/staff/login?error=staff-access-required");
}
