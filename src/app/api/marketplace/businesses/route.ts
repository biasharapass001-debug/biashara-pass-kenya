import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const q=request.nextUrl.searchParams.get("q")?.trim()||"";
 const town=request.nextUrl.searchParams.get("town")?.trim()||"";
 const county=request.nextUrl.searchParams.get("county")?.trim()||"";
 const result=await db.query(`SELECT b.id,b.name,b.slug,b.description,b.phone,b.whatsapp_phone,b.county,b.town,b.address,b.verification_status,
 (SELECT count(*)::int FROM products p WHERE p.business_id=b.id AND p.status='active') AS active_products
 FROM businesses b WHERE b.status='active' AND ($1='' OR b.name ILIKE '%'||$1||'%' OR b.description ILIKE '%'||$1||'%')
 AND ($2='' OR b.town ILIKE $2) AND ($3='' OR b.county ILIKE $3)
 ORDER BY (b.verification_status='verified') DESC,b.name LIMIT 50`,[q,town,county]);
 return NextResponse.json({businesses:result.rows});
}
