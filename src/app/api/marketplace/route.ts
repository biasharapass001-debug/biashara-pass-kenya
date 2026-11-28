import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 100);
  const category = (req.nextUrl.searchParams.get("category") || "").trim().slice(0, 80);
  const county = (req.nextUrl.searchParams.get("county") || "").trim().slice(0, 80);
  const town = (req.nextUrl.searchParams.get("town") || "").trim().slice(0, 80);
  const verified = req.nextUrl.searchParams.get("verified") === "true";
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  const radiusKm = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get("radius") || 10)));
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  try {
    const values: unknown[] = [];
    const where: string[] = ["p.status = 'active'", "b.status = 'active'"];
    const add = (v: unknown) => { values.push(v); return "$" + values.length; };
    if (q) { const x=add("%"+q+"%"); where.push("(p.title ILIKE "+x+" OR p.description ILIKE "+x+" OR b.name ILIKE "+x+")"); }
    if (category) { const x=add(category); where.push("c.name = "+x); }
    if (county) { const x=add(county); where.push("b.county = "+x); }
    if (town) { const x=add(town); where.push("b.town = "+x); }
    if (verified) where.push("b.verification_status = 'verified'");
    let distance = "NULL::double precision";
    if (hasPoint) {
      const point=add(lng), point2=add(lat), radius=add(radiusKm*1000);
      distance = "ST_Distance(b.location, ST_SetSRID(ST_MakePoint("+point+", "+point2+"),4326)::geography)";
      where.push("ST_DWithin(b.location, ST_SetSRID(ST_MakePoint("+point+", "+point2+"),4326)::geography, "+radius+")");
    }
    const sql = `SELECT p.id, p.title, p.description, p.price_kes, p.old_price_kes, p.stock_quantity, c.name AS category, b.id AS business_id, b.name AS business_name, b.town, b.county, b.phone, b.whatsapp_phone, b.verification_status, ${distance} AS distance_m
      FROM products p JOIN businesses b ON b.id=p.business_id LEFT JOIN categories c ON c.id=p.category_id
      WHERE ${where.join(" AND ")}
      ORDER BY ${hasPoint ? "distance_m ASC NULLS LAST," : ""} p.created_at DESC LIMIT 60`;
    const result=await pool.query(sql,values);
    return NextResponse.json({ products: result.rows });
  } catch {
    return NextResponse.json({ error: "Marketplace search is temporarily unavailable." }, { status: 503 });
  }
}
