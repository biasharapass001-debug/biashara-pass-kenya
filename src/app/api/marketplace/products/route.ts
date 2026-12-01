import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const town = request.nextUrl.searchParams.get("town")?.trim() ?? "";
  const category = request.nextUrl.searchParams.get("category")?.trim() ?? "";
  const verified = request.nextUrl.searchParams.get("verified") === "true";
  const latRaw=request.nextUrl.searchParams.get("lat"),lngRaw=request.nextUrl.searchParams.get("lng");
  const parsedLat=latRaw===null?null:Number(latRaw),parsedLng=lngRaw===null?null:Number(lngRaw);
  const validCoords=parsedLat!==null&&parsedLng!==null&&Number.isFinite(parsedLat)&&Number.isFinite(parsedLng)&&Math.abs(parsedLat)<=90&&Math.abs(parsedLng)<=180;
  const lat=validCoords?parsedLat:null,lng=validCoords?parsedLng:null;
  const radius=Math.min(100,Math.max(1,Number(request.nextUrl.searchParams.get("radius")||10)));
  const limit = Math.min(Number(request.nextUrl.searchParams.get("limit") || 24), 60);
  const result = await db.query(
    `SELECT p.id, p.title, p.description, p.price_kes, p.old_price_kes, p.stock_quantity, p.availability_status,
            p.slug, b.id AS business_id, b.name AS business_name, b.slug AS business_slug,
            b.county, b.town, b.address, b.phone, b.verification_status,
            c.name AS category, CASE WHEN $5::double precision IS NULL THEN NULL ELSE ST_Distance(b.location,ST_SetSRID(ST_MakePoint($6,$5),4326)::geography)/1000 END AS distance_km, (SELECT image_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY sort_order LIMIT 1) AS image_url
     FROM products p JOIN businesses b ON b.id=p.business_id
     LEFT JOIN categories c ON c.id=p.category_id
     WHERE p.status='active' AND b.status='active'
       AND ($1='' OR p.title ILIKE '%'||$1||'%' OR b.name ILIKE '%'||$1||'%')
       AND ($2='' OR b.town ILIKE $2)
       AND ($3='' OR c.slug=$3)
       AND (NOT $4 OR b.verification_status='verified')
       AND ($5::double precision IS NULL OR (b.location IS NOT NULL AND ST_DWithin(b.location,ST_SetSRID(ST_MakePoint($6,$5),4326)::geography,$7*1000)))
     ORDER BY CASE WHEN $5::double precision IS NULL THEN NULL ELSE ST_Distance(b.location,ST_SetSRID(ST_MakePoint($6,$5),4326)::geography) END NULLS LAST,p.created_at DESC LIMIT $8`,
    [q, town, category, verified, lat, lng, radius, limit]
  );
  return NextResponse.json({ products: result.rows });
}
