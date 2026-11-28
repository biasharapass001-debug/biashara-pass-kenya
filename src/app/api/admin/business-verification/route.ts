import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function GET(){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});if(!user.roles.includes("super_admin"))return NextResponse.json({error:"Administrator access required"},{status:403});
 const r=await db.query(`SELECT b.id,b.name,b.phone,b.county,b.town,b.address,b.created_at,u.full_name AS owner_name
 FROM businesses b LEFT JOIN app_users u ON u.id=b.owner_user_id WHERE b.verification_status='pending' ORDER BY b.created_at ASC LIMIT 100`);return NextResponse.json({businesses:r.rows});}
export async function PATCH(request:NextRequest){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});if(!user.roles.includes("super_admin"))return NextResponse.json({error:"Administrator access required"},{status:403});
 const body=await request.json(),id=String(body.business_id||""),status=String(body.status||"");if(!id||!["verified","rejected"].includes(status))return NextResponse.json({error:"Choose a business and a valid verification decision."},{status:400});
 const r=await db.query("UPDATE businesses SET verification_status=$1,status=CASE WHEN $1='verified' THEN 'active' ELSE 'hidden' END,updated_at=now() WHERE id=$2 AND verification_status='pending' RETURNING id,name,verification_status,status",[status,id]);
 if(!r.rowCount)return NextResponse.json({error:"Pending business not found."},{status:404});
 await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'business',$3,$4)",[user.id,"business."+status,id,JSON.stringify({verification_status:status})]);
 return NextResponse.json({business:r.rows[0]});}
