import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function BusinessLoginPage() {
  const user = await currentUser();
  if (user?.roles.includes("admin")) redirect("/staff/admin");
  if (user?.roles.includes("agent")) redirect("/staff/agent");
  if (user) redirect("/business/dashboard");
  redirect("/auth/sign-in?next=%2Fbusiness%2Fdashboard");
}
