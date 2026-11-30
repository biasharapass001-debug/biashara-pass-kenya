import { auth } from "@/lib/auth/server";
import { db } from "@/lib/db";

export type AppRole = "customer" | "vendor" | "agent" | "admin";
export async function currentUser() {
  const { data, error } = await auth.getSession();
  if (error || !data?.user) return null;
  const identity = data.user;
  const result = await db.query(
    `INSERT INTO app_users (auth_user_id, email, full_name, status)
     VALUES ($1, $2, $3, 'active')
     ON CONFLICT (auth_user_id) DO UPDATE SET email = EXCLUDED.email, full_name = EXCLUDED.full_name, updated_at = now()
     RETURNING id, email, phone, full_name, preferred_language, status, must_change_password`,
    [identity.id, identity.email ?? null, identity.name || identity.email || "Biashara Pass user"]
  );
  const user = result.rows[0];
  await db.query("INSERT INTO user_roles(user_id, role) VALUES ($1, 'customer') ON CONFLICT DO NOTHING", [user.id]);
  const roles = await db.query("SELECT role FROM user_roles WHERE user_id = $1", [user.id]);
  return { ...user, roles: roles.rows.map((r: {role:string}) => r.role as AppRole) };
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}
export async function hasRole(userId: string, role: AppRole) {
  const r = await db.query("SELECT 1 FROM user_roles WHERE user_id=$1 AND role=$2", [userId, role]);
  return Boolean(r.rowCount);
}
