import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth/server";
import { currentUser } from "@/lib/session";

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return fail("Sign in required.", 401);
  if (!user.roles.includes("agent") && !user.roles.includes("admin")) return fail("Staff access required.", 403);
  if (!user.must_change_password) return fail("Your password setup is already complete.", 409);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail("Enter your current and new passwords.");
  }

  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");
  const confirmPassword = String(body.confirmPassword || "");
  if (!currentPassword || newPassword.length < 8) return fail("Your new password must be at least 8 characters.");
  if (newPassword !== confirmPassword) return fail("The new passwords do not match.");

  try {
    await auth.api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
    await db.query("UPDATE app_users SET must_change_password=false, updated_at=now() WHERE id=$1", [user.id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("First-login password update failed", error);
    return fail("The temporary password is incorrect or the new password could not be saved.", 400);
  }
}
