import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = await request.json();
  const name = String(body.name || "").trim();
  const county = String(body.county || "").trim();
  const town = String(body.town || "").trim();
  const phone = String(body.phone || "").trim();
  if (name.length < 2 || !county || !town || phone.length < 7)
    return NextResponse.json({ error: "Business name, county, town and valid phone are required." }, { status: 400 });
  const slugBase = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "business";
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const slug = slugBase + "-" + Math.random().toString(36).slice(2, 7);
    const created = await client.query(
      `INSERT INTO businesses(owner_user_id,name,slug,description,phone,whatsapp_phone,county,town,address,verification_status,status)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending','active') RETURNING *`,
      [user.id,name,slug,String(body.description||""),phone,String(body.whatsapp_phone||phone),county,town,String(body.address||"")]
    );
    await client.query("INSERT INTO user_roles(user_id,role) VALUES($1,'vendor') ON CONFLICT DO NOTHING",[user.id]);
    await client.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'business.created','business',$2,$3)",[user.id,created.rows[0].id,JSON.stringify({verification_status:"pending"})]);
    await client.query("COMMIT");
    return NextResponse.json({ business: created.rows[0] }, { status: 201 });
  } catch (e) {
    await client.query("ROLLBACK");
    console.error(e);
    return NextResponse.json({ error: "Could not register business." }, { status: 500 });
  } finally { client.release(); }
}
