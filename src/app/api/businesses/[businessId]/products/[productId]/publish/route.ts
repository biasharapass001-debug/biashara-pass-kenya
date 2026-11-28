import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
export async function POST(_:Request,context:{params:Promise<{businessId:string;productId:string}>}){
 const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const {businessId,productId}=await context.params;
 const result=await db.query(`UPDATE products p SET status='active',updated_at=now()
 FROM businesses b WHERE p.id=$1 AND p.business_id=$2 AND b.id=p.business_id AND b.owner_user_id=$3
 AND b.verification_status='verified' AND b.status='active' RETURNING p.*`,[productId,businessId,user.id]);
 if(!result.rowCount)return NextResponse.json({error:"Only products belonging to your verified, active shop can be published."},{status:403});
 return NextResponse.json({product:result.rows[0]});
}
