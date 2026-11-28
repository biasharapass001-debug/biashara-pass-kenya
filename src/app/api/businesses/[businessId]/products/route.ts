import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

export async function POST(request: NextRequest, context: { params: Promise<{businessId:string}> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({error:"Sign in required"},{status:401});
  const { businessId } = await context.params;
  const body = await request.json();
  const title = String(body.title || "").trim();
  const price = Number(body.price_kes);
  if (title.length < 2 || !Number.isFinite(price) || price <= 0)
    return NextResponse.json({error:"A product title and positive KES price are required."},{status:400});
  const owned = await db.query("SELECT id FROM businesses WHERE id=$1 AND owner_user_id=$2",[businessId,user.id]);
  if (!owned.rowCount) return NextResponse.json({error:"Business not found or access denied."},{status:404});
  const count = await db.query("SELECT count(*)::int AS total FROM products WHERE business_id=$1 AND status <> 'archived'",[businessId]);
  const plan = await db.query(`SELECT p.product_limit FROM subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.business_id=$1 AND s.status='active' AND s.expires_at>now() ORDER BY s.expires_at DESC LIMIT 1`,[businessId]);
  const cap = plan.rows[0]?.product_limit ?? 100;
  if (count.rows[0].total >= cap) return NextResponse.json({error:`Your current listing limit is ${cap} products.`},{status:403});
  const category = body.category_slug ? await db.query("SELECT id FROM categories WHERE slug=$1 AND is_active=true",[String(body.category_slug)]) : {rows:[]};
  const slug = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)+"-"+Math.random().toString(36).slice(2,6);
  const result = await db.query(
    `INSERT INTO products(business_id,category_id,title,slug,description,price_kes,old_price_kes,stock_quantity,status)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,'draft') RETURNING *`,
    [businessId,category.rows[0]?.id??null,title,slug,String(body.description||""),price,body.old_price_kes?Number(body.old_price_kes):null,Math.max(0,Number(body.stock_quantity||0))]
  );
  return NextResponse.json({product:result.rows[0]}, {status:201});
}


export async function GET(_:Request,context:{params:Promise<{businessId:string}>}) {
 const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const {businessId}=await context.params;
 const owned=await db.query("SELECT id FROM businesses WHERE id=$1 AND owner_user_id=$2",[businessId,user.id]);
 if(!owned.rowCount)return NextResponse.json({error:"Not found"},{status:404});
 const products=await db.query("SELECT id,title,description,price_kes,stock_quantity,status,created_at FROM products WHERE business_id=$1 ORDER BY created_at DESC",[businessId]);
 return NextResponse.json({products:products.rows});
}
