import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
export async function POST(_:Request,context:{params:Promise<{businessId:string;productId:string}>}){
 const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const {businessId,productId}=await context.params;
 const result=await db.query(`UPDATE products p SET status='active',updated_at=now()
 FROM businesses b WHERE p.id=$1 AND p.business_id=$2 AND b.id=p.business_id AND b.owner_user_id=$3
 AND b.verification_status='verified' AND b.status='active' AND EXISTS(SELECT 1 FROM subscriptions s WHERE s.business_id=b.id AND s.status='active' AND s.expires_at>now()) RETURNING p.*`,[productId,businessId,user.id]);
 if(!result.rowCount)return NextResponse.json({error:"Your shop must be Admin-approved, verified and have an active paid subscription before publishing."},{status:403});
 return NextResponse.json({product:result.rows[0]});
}
