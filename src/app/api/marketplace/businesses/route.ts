import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const q=request.nextUrl.searchParams.get("q")?.trim()||"";
 const town=request.nextUrl.searchParams.get("town")?.trim()||"";
 const county=request.nextUrl.searchParams.get("county")?.trim()||"";
 const latRaw=request.nextUrl.searchParams.get("lat"),lngRaw=request.nextUrl.searchParams.get("lng");
 const parsedLat=latRaw===null?null:Number(latRaw),parsedLng=lngRaw===null?null:Number(lngRaw);
 const validCoords=parsedLat!==null&&parsedLng!==null&&Number.isFinite(parsedLat)&&Number.isFinite(parsedLng)&&Math.abs(parsedLat)<=90&&Math.abs(parsedLng)<=180;
 const lat=validCoords?parsedLat:null,lng=validCoords?parsedLng:null;
 const radius=Math.min(100,Math.max(1,Number(request.nextUrl.searchParams.get("radius")||10)));
 const result=await db.query(`SELECT b.id,b.name,b.slug,b.description,b.phone,b.whatsapp_phone,b.county,b.town,b.address,b.verification_status,
 CASE WHEN $4::double precision IS NULL THEN NULL ELSE ST_Distance(b.location,ST_SetSRID(ST_MakePoint($5,$4),4326)::geography)/1000 END AS distance_km,
 (SELECT count(*)::int FROM products p WHERE p.business_id=b.id AND p.status='active') AS active_products
 FROM businesses b WHERE b.status='active' AND ($1='' OR b.name ILIKE '%'||$1||'%' OR b.description ILIKE '%'||$1||'%')
 AND ($2='' OR b.town ILIKE $2) AND ($3='' OR b.county ILIKE $3)
 AND ($1='' OR EXISTS (SELECT 1 FROM products sp WHERE sp.business_id=b.id AND sp.status='active' AND sp.title ILIKE '%'||$1||'%') OR b.name ILIKE '%'||$1||'%' OR b.description ILIKE '%'||$1||'%')
 AND ($4::double precision IS NULL OR (b.location IS NOT NULL AND ST_DWithin(b.location,ST_SetSRID(ST_MakePoint($5,$4),4326)::geography,$6*1000)))
 ORDER BY CASE WHEN $4::double precision IS NULL THEN NULL ELSE ST_Distance(b.location,ST_SetSRID(ST_MakePoint($5,$4),4326)::geography) END NULLS LAST,(b.verification_status='verified') DESC,b.name LIMIT 50`,[q,town,county,lat,lng,radius]);
 return NextResponse.json({businesses:result.rows});
}
