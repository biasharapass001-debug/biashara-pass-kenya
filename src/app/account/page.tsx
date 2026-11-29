import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AccountLandingPage() {
  const user = await currentUser();
  if (!user) redirect("/auth/sign-in");
  if (user.status !== "active") redirect("/auth/sign-in?error=account-disabled");

  if (user.roles.includes("admin")) redirect("/staff/admin");
  if (user.roles.includes("agent")) redirect("/staff/agent");

  if (user.roles.includes("vendor")) redirect("/business/dashboard");
  const ownedBusiness = await db.query(
    "SELECT id FROM businesses WHERE owner_user_id=$1 LIMIT 1",
    [user.id]
  );
  if (ownedBusiness.rowCount) redirect("/business/dashboard");

  redirect("/");
}
