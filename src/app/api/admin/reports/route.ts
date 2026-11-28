import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function GET(){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});if(!user.roles.includes("super_admin"))return NextResponse.json({error:"Administrator access required"},{status:403});
 const r=await db.query(`SELECT r.*,u.full_name AS reporter_name FROM reports r LEFT JOIN app_users u ON u.id=r.reporter_user_id ORDER BY CASE WHEN r.status='open' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 100`);return NextResponse.json({reports:r.rows});}
export async function PATCH(request:NextRequest){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});if(!user.roles.includes("super_admin"))return NextResponse.json({error:"Administrator access required"},{status:403});
 const body=await request.json(),id=String(body.report_id||""),status=String(body.status||"");if(!id||!["reviewing","resolved","dismissed"].includes(status))return NextResponse.json({error:"Invalid report update."},{status:400});
 const r=await db.query("UPDATE reports SET status=$1 WHERE id=$2 RETURNING *",[status,id]);if(!r.rowCount)return NextResponse.json({error:"Report not found."},{status:404});
 await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'report.status_changed','report',$2,$3)",[user.id,id,JSON.stringify({status})]);return NextResponse.json({report:r.rows[0]});}
