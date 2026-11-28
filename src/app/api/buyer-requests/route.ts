import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
export async function POST(request:NextRequest){
 const user=await currentUser(); if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const body=await request.json(); const title=String(body.title||"").trim(); const description=String(body.description||"").trim();
 const radius=Math.min(100,Math.max(1,Number(body.radius_km||5))); const budget=body.budget_max_kes?Number(body.budget_max_kes):null;
 if(title.length<3||title.length>120)return NextResponse.json({error:"Request title must be 3–120 characters."},{status:400});
 if(budget!==null&&(!Number.isFinite(budget)||budget<0))return NextResponse.json({error:"Enter a valid maximum budget."},{status:400});
 const cat=body.category_slug?await db.query("SELECT id FROM categories WHERE slug=$1 AND is_active=true",[String(body.category_slug)]):{rows:[]};
 const lat=body.latitude==null?null:Number(body.latitude),lng=body.longitude==null?null:Number(body.longitude);
 if((lat===null)!==(lng===null)||(lat!==null&&lng!==null&&(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)))return NextResponse.json({error:"Invalid location coordinates."},{status:400});
 const result=await db.query(`INSERT INTO buyer_requests(customer_user_id,title,description,category_id,budget_max_kes,radius_km,location)
 VALUES($1,$2,$3,$4,$5,$6,CASE WHEN $7::double precision IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($8,$7),4326)::geography END) RETURNING id,title,description,budget_max_kes,radius_km,status,expires_at,created_at`,
 [user.id,title,description,cat.rows[0]?.id??null,budget,radius,lat,lng]);
 return NextResponse.json({request:result.rows[0]},{status:201});
}
export async function GET(){
 const result=await db.query(`SELECT r.id,r.title,r.description,r.budget_max_kes,r.radius_km,r.expires_at,r.created_at,c.name AS category
 FROM buyer_requests r LEFT JOIN categories c ON c.id=r.category_id WHERE r.status='open' AND r.expires_at>now() ORDER BY r.created_at DESC LIMIT 50`);
 return NextResponse.json({requests:result.rows});
}
