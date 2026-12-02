import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (user.status !== "active") return NextResponse.json({ error: "Your account is not active. Contact support." }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please submit valid business details." }, { status: 400 });
  }

  const name = String(body.name || "").trim();
  const county = String(body.county || "").trim();
  const town = String(body.town || "").trim();
  const phone = String(body.phone || "").trim();
  const address = String(body.address || "").trim();
  const description = String(body.description || "").trim();
  const latitude = body.latitude == null ? null : Number(body.latitude);
  const longitude = body.longitude == null ? null : Number(body.longitude);

  if (name.length < 2 || name.length > 120 || !county || county.length > 80 || !town || town.length > 100 || phone.length < 7 || phone.length > 30) {
    return NextResponse.json({ error: "Enter a business name, county, town and valid contact phone." }, { status: 400 });
  }
  if (latitude === null || longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return NextResponse.json({ error: "Pin your business location on the map before submitting." }, { status: 400 });
  }

  const suspended=await db.query("SELECT id FROM businesses WHERE owner_user_id=$1 AND status='suspended' LIMIT 1",[user.id]);
  if(suspended.rowCount)return NextResponse.json({error:"Your existing shop is suspended. Contact Biashara Pass Admin before registering another business."},{status:403});

  const slugBase = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "business";
  const client = await db.connect();

  try {
    await client.query("BEGIN");
    const slug = slugBase + "-" + crypto.randomUUID().slice(0, 8);
    const created = await client.query(
      `INSERT INTO businesses(owner_user_id,name,slug,description,phone,whatsapp_phone,county,town,address,location,verification_status,status)
       VALUES($1,$2,$3,$4,$5,$5,$6,$7,$8,ST_SetSRID(ST_MakePoint($10,$9),4326)::geography,'pending','pending')
       RETURNING id,name,slug,phone,county,town,address,ST_Y(location::geometry) AS latitude,ST_X(location::geometry) AS longitude,status,verification_status,created_at`,
      [user.id, name, slug, description.slice(0, 3000), phone, county, town, address.slice(0, 300), latitude, longitude]
    );

    await client.query(
      "INSERT INTO user_roles(user_id,role) VALUES($1,'vendor') ON CONFLICT DO NOTHING",
      [user.id]
    );
    const trialPlan=await client.query("SELECT id FROM plans WHERE is_active=true ORDER BY CASE WHEN name='Business Pass' THEN 0 ELSE 1 END,created_at LIMIT 1");
    if(trialPlan.rowCount){
      await client.query("INSERT INTO subscriptions(business_id,plan_id,status,starts_at,expires_at,is_trial) SELECT $1,$2,'active',now(),TIMESTAMPTZ '2026-12-10 23:59:59 Africa/Nairobi',true WHERE now() <= TIMESTAMPTZ '2026-12-10 23:59:59 Africa/Nairobi'",[created.rows[0].id,trialPlan.rows[0].id]);
    }
    await client.query(
      "INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'business.created','business',$2,$3::jsonb)",
      [user.id, created.rows[0].id, JSON.stringify({ verification_status: "pending", registration_source: "business_owner", campaign: "free_registration_trial_until_2026_12_10" })]
    );
    await client.query("COMMIT");
    return NextResponse.json({ business: created.rows[0] }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Business owner registration failed", error);
    return NextResponse.json({ error: "Could not register your business. Please review the details and try again." }, { status: 500 });
  } finally {
    client.release();
  }
}
