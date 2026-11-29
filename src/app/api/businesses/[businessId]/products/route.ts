import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
export async function POST(request:NextRequest,context:{params:Promise<{businessId:string}>}){
 const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const {businessId}=await context.params;const body=await request.json();const title=String(body.title||"").trim();const price=Number(body.price_kes);const stock=Number(body.stock_quantity??0);const images=Array.isArray(body.images)?body.images:[];
 if(title.length<2||!Number.isFinite(price)||price<=0)return NextResponse.json({error:"A product title and positive KES price are required."},{status:400});
 if(!Number.isInteger(stock)||stock<0)return NextResponse.json({error:"Stock quantity must be zero or a positive whole number."},{status:400});
 if(images.length>5||images.some((x:unknown)=>typeof x!=="string"||!/^data:image\/(jpeg|png|webp);base64,/.test(x)))return NextResponse.json({error:"Add up to 5 valid product photos."},{status:400});
 if(images.some((x:string)=>x.length>700000))return NextResponse.json({error:"One photo is too large. Please choose a smaller image."},{status:413});
 const owned=await db.query(`SELECT b.id,b.status,b.verification_status,
 EXISTS(SELECT 1 FROM subscriptions s WHERE s.business_id=b.id AND s.status='active' AND s.expires_at>now()) AS subscription_active
 FROM businesses b WHERE b.id=$1 AND b.owner_user_id=$2`,[businessId,user.id]);
 if(!owned.rowCount)return NextResponse.json({error:"Business not found or access denied."},{status:404});
 const access=owned.rows[0];
 if(access.status==='suspended')return NextResponse.json({error:"Your shop is suspended. You can sign in and view your dashboard, but product changes are disabled. Contact Biashara Pass Admin."},{status:403});
 if(access.status!=='active'||access.verification_status!=='verified')return NextResponse.json({error:"Your shop is awaiting Admin approval and verification. Product tools will unlock after approval."},{status:403});
 if(!access.subscription_active)return NextResponse.json({error:"Your subscription is not active. Please complete payment and wait for Admin activation before adding products."},{status:403});
 const count=await db.query("SELECT count(*)::int AS total FROM products WHERE business_id=$1 AND status <> 'archived'",[businessId]);
 const plan=await db.query(`SELECT p.product_limit FROM subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.business_id=$1 AND s.status='active' AND s.expires_at>now() ORDER BY s.expires_at DESC LIMIT 1`,[businessId]);
 const cap=plan.rows[0]?.product_limit??0;if(count.rows[0].total>=cap)return NextResponse.json({error:`Your current listing limit is ${cap} products.`},{status:403});
 const category=body.category_slug?await db.query("SELECT id FROM categories WHERE slug=$1 AND is_active=true",[String(body.category_slug)]):{rows:[]};if(!category.rows[0])return NextResponse.json({error:"Please choose a valid product category."},{status:400});
 const slug=title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)+"-"+Math.random().toString(36).slice(2,6);
 const client=await db.connect();try{await client.query("BEGIN");const result=await client.query(`INSERT INTO products(business_id,category_id,title,slug,description,price_kes,old_price_kes,stock_quantity,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'draft') RETURNING *`,[businessId,category.rows[0].id,title,slug,String(body.description||""),price,body.old_price_kes?Number(body.old_price_kes):null,stock]);for(let i=0;i<images.length;i++)await client.query("INSERT INTO product_images(product_id,image_url,sort_order) VALUES($1,$2,$3)",[result.rows[0].id,images[i],i]);await client.query("COMMIT");return NextResponse.json({product:result.rows[0],image_count:images.length},{status:201})}catch(error){await client.query("ROLLBACK");console.error("Product creation failed",error);return NextResponse.json({error:"Product could not be saved. Please try again."},{status:500})}finally{client.release()}
}
export async function GET(_:Request,context:{params:Promise<{businessId:string}>}){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});const {businessId}=await context.params;const owned=await db.query("SELECT id FROM businesses WHERE id=$1 AND owner_user_id=$2",[businessId,user.id]);if(!owned.rowCount)return NextResponse.json({error:"Not found"},{status:404});const products=await db.query(`SELECT p.id,p.title,p.description,p.price_kes,p.stock_quantity,p.status,p.created_at,COALESCE((SELECT json_agg(pi.image_url ORDER BY pi.sort_order) FROM product_images pi WHERE pi.product_id=p.id),'[]'::json) AS images FROM products p WHERE p.business_id=$1 ORDER BY p.created_at DESC`,[businessId]);return NextResponse.json({products:products.rows})}
