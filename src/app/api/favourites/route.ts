import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function GET(){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const r=await db.query(`SELECT f.created_at,p.id AS product_id,p.title AS product_title,p.price_kes,b.id AS business_id,b.name AS business_name,b.town
 FROM favourites f LEFT JOIN products p ON p.id=f.product_id LEFT JOIN businesses b ON b.id=COALESCE(f.business_id,p.business_id)
 WHERE f.user_id=$1 ORDER BY f.created_at DESC`,[user.id]);return NextResponse.json({favourites:r.rows});}
export async function POST(request:NextRequest){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});const body=await request.json();
 const businessId=body.business_id?String(body.business_id):null,productId=body.product_id?String(body.product_id):null;if(Boolean(businessId)===Boolean(productId))return NextResponse.json({error:"Choose one shop or product to save."},{status:400});
 if(productId){const p=await db.query("SELECT id FROM products WHERE id=$1 AND status='active'",[productId]);if(!p.rowCount)return NextResponse.json({error:"Product not found."},{status:404});}
 else {const b=await db.query("SELECT id FROM businesses WHERE id=$1 AND status='active'",[businessId]);if(!b.rowCount)return NextResponse.json({error:"Shop not found."},{status:404});}
 await db.query("INSERT INTO favourites(user_id,business_id,product_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[user.id,businessId,productId]);return NextResponse.json({saved:true},{status:201});}
export async function DELETE(request:NextRequest){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});const body=await request.json();
 await db.query("DELETE FROM favourites WHERE user_id=$1 AND (($2::uuid IS NOT NULL AND business_id=$2) OR ($3::uuid IS NOT NULL AND product_id=$3))",[user.id,body.business_id||null,body.product_id||null]);return NextResponse.json({removed:true});}
