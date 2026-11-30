import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!user.roles.includes("agent") && !user.roles.includes("admin")) {
    return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  }
  if (!user.must_change_password) {
    return NextResponse.json({ error: "Your password setup is already complete." }, { status: 409 });
  }

  // The browser completes Neon Managed Auth's changePassword() first.
  // This endpoint only clears the application-level first-login gate.
  await db.query(
    "UPDATE app_users SET must_change_password=false, updated_at=now() WHERE id=$1",
    [user.id]
  );
  return NextResponse.json({ success: true });
}
