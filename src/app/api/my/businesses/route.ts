import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function GET(){
 const user=await currentUser();
 if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const r=await db.query(`SELECT b.*,
  (SELECT count(*)::int FROM products p WHERE p.business_id=b.id AND p.status<>'removed') AS product_count,
  (SELECT s.status FROM subscriptions s WHERE s.business_id=b.id ORDER BY s.created_at DESC LIMIT 1) AS subscription_status,
  (SELECT s.expires_at FROM subscriptions s WHERE s.business_id=b.id ORDER BY s.created_at DESC LIMIT 1) AS subscription_expires_at,\n  (SELECT s.is_trial FROM subscriptions s WHERE s.business_id=b.id ORDER BY s.created_at DESC LIMIT 1) AS subscription_is_trial,
  EXISTS(SELECT 1 FROM subscriptions s WHERE s.business_id=b.id AND s.status='active' AND s.expires_at>now()) AS subscription_active,
  COALESCE((SELECT u.posts_count FROM business_daily_product_posts u WHERE u.business_id=b.id AND u.posting_date=(now() AT TIME ZONE 'Africa/Nairobi')::date),0)::int AS daily_posts_used,
  100::int AS daily_posts_limit
 FROM businesses b WHERE b.owner_user_id=$1 ORDER BY b.created_at DESC`,[user.id]);
 return NextResponse.json({businesses:r.rows});
}