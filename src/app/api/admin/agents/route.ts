import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function POST(request:NextRequest){const admin=await currentUser();if(!admin)return NextResponse.json({error:"Sign in required"},{status:401});if(!admin.roles.includes("super_admin"))return NextResponse.json({error:"Administrator access required"},{status:403});
 const body=await request.json(),email=String(body.email||"").trim().toLowerCase(),status=body.status==="approved"?"approved":"pending";
 if(!email)return NextResponse.json({error:"Agent email is required."},{status:400});
 const u=await db.query("SELECT id FROM app_users WHERE lower(email)=lower($1)",[email]);if(!u.rowCount)return NextResponse.json({error:"The user must create a Biashara Pass account first."},{status:404});
 await db.query("INSERT INTO user_roles(user_id,role) VALUES($1,'agent') ON CONFLICT DO NOTHING",[u.rows[0].id]);
 const r=await db.query(`INSERT INTO agents(user_id,status,county,town) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET status=EXCLUDED.status,county=EXCLUDED.county,town=EXCLUDED.town RETURNING *`,[u.rows[0].id,status,String(body.county||""),String(body.town||"")]);
 await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'agent.provisioned','agent',$2,$3)",[admin.id,r.rows[0].id,JSON.stringify({email,status})]);
 return NextResponse.json({agent:r.rows[0]},{status:201});}


export async function GET(){const admin=await currentUser();if(!admin)return NextResponse.json({error:"Sign in required"},{status:401});if(!admin.roles.includes("super_admin"))return NextResponse.json({error:"Administrator access required"},{status:403});
 const r=await db.query(`SELECT a.id,a.status,a.county,a.town,u.full_name,u.email FROM agents a JOIN app_users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 100`);return NextResponse.json({agents:r.rows});}


export async function PATCH(request:NextRequest){const admin=await currentUser();if(!admin)return NextResponse.json({error:"Sign in required"},{status:401});if(!admin.roles.includes("super_admin"))return NextResponse.json({error:"Administrator access required"},{status:403});
 const body=await request.json(),id=String(body.agent_id||""),status=String(body.status||"");if(!id||!["approved","suspended","pending"].includes(status))return NextResponse.json({error:"Invalid agent update."},{status:400});
 const r=await db.query("UPDATE agents SET status=$1 WHERE id=$2 RETURNING id,status,user_id",[status,id]);if(!r.rowCount)return NextResponse.json({error:"Agent not found."},{status:404});
 await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'agent',$3,$4)",[admin.id,"agent."+status,id,JSON.stringify({status})]);return NextResponse.json({agent:r.rows[0]});}
