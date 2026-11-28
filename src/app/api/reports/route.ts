import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function POST(request:NextRequest){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const body=await request.json(),type=String(body.target_type||""),id=String(body.target_id||""),reason=String(body.reason||"").trim(),details=String(body.details||"").trim();
 if(!["business","product","conversation","user"].includes(type)||!id||reason.length<3)return NextResponse.json({error:"Choose what to report and provide a reason."},{status:400});
 if(type==="conversation"){const c=await db.query(`SELECT c.id FROM conversations c JOIN businesses b ON b.id=c.business_id WHERE c.id=$1 AND (c.customer_user_id=$2 OR b.owner_user_id=$2)`,[id,user.id]);if(!c.rowCount)return NextResponse.json({error:"Conversation not found."},{status:404});}
 const r=await db.query("INSERT INTO reports(reporter_user_id,target_type,target_id,reason,details) VALUES($1,$2,$3,$4,$5) RETURNING id,status,created_at",[user.id,type,id,reason,details]);
 await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'report.created',$2,$3,$4)",[user.id,type,id,JSON.stringify({report_id:r.rows[0].id})]);
 return NextResponse.json({report:r.rows[0]},{status:201});
}
