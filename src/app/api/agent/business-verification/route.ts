import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";

async function approvedAgent(){
 const user=await currentUser();
 if(!user)return {error:"Sign in required",status:401 as const};
 if(!user.roles.includes("agent"))return {error:"Field agent access required",status:403 as const};
 const agent=await db.query("SELECT id,status FROM agents WHERE user_id=$1 LIMIT 1",[user.id]);
 if(!agent.rowCount||agent.rows[0].status!=="approved")return {error:"Your field agent account is not approved.",status:403 as const};
 return {user,agentId:String(agent.rows[0].id)};
}

export async function GET(){
 const auth=await approvedAgent();
 if("error" in auth)return NextResponse.json({error:auth.error},{status:auth.status});
 try{
  const queue=await db.query(`SELECT b.id,b.name,b.phone,b.county,b.town,b.address,b.description,b.verification_status,b.status,b.created_at,
   u.full_name AS owner_name,u.email AS owner_email,
   registrar.full_name AS registered_by,
   a.id AS agent_id
   FROM businesses b
   LEFT JOIN app_users u ON u.id=b.owner_user_id
   LEFT JOIN agents a ON a.id=b.registered_by_agent_id
   LEFT JOIN app_users registrar ON registrar.id=a.user_id
   WHERE b.registered_by_agent_id=$1 AND b.verification_status IN ('pending','rejected','verified')
   ORDER BY CASE WHEN b.verification_status='pending' THEN 0 WHEN b.verification_status='rejected' THEN 1 ELSE 2 END,b.created_at DESC
   LIMIT 250`,[auth.agentId]);
  const counts=await db.query(`SELECT count(*)::int AS total,
   count(*) FILTER(WHERE verification_status='pending')::int AS pending,
   count(*) FILTER(WHERE verification_status='verified')::int AS verified,
   count(*) FILTER(WHERE verification_status='rejected')::int AS rejected
   FROM businesses WHERE registered_by_agent_id=$1`,[auth.agentId]);
  return NextResponse.json({businesses:queue.rows,counts:counts.rows[0]||{}});
 }catch(error){console.error("Agent verification queue failed",error);return NextResponse.json({error:"Could not load business verification queue."},{status:500});}
}

export async function PATCH(request:NextRequest){
 const auth=await approvedAgent();
 if("error" in auth)return NextResponse.json({error:auth.error},{status:auth.status});
 let body:Record<string,unknown>;
 try{body=await request.json();}catch{return NextResponse.json({error:"Submit a valid verification decision."},{status:400});}
 const id=String(body.id||"").trim(),status=String(body.status||"").trim(),reason=String(body.reason||"").trim().slice(0,1000);
 if(!id)return NextResponse.json({error:"Business ID is required."},{status:400});
 if(!["verified","rejected"].includes(status))return NextResponse.json({error:"Choose verify or reject."},{status:400});
 if(status==="rejected"&&!reason)return NextResponse.json({error:"Enter a reason when rejecting a business."},{status:400});
 const client=await db.connect();
 try{
  await client.query("BEGIN");
  const existing=await client.query("SELECT id,name,verification_status FROM businesses WHERE id=$1 AND registered_by_agent_id=$2 FOR UPDATE",[id,auth.agentId]);
  if(!existing.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Business not found."},{status:404});}
  if(existing.rows[0].verification_status==="verified"&&status==="rejected"){await client.query("ROLLBACK");return NextResponse.json({error:"A verified business must be reviewed by Admin before its verification can be reversed."},{status:409});}
  const updated=await client.query(`UPDATE businesses SET verification_status=$1,
    status=CASE WHEN $1='rejected' THEN 'hidden' WHEN $1='verified' AND status='hidden' THEN 'pending' ELSE status END,
    updated_at=now() WHERE id=$2 AND registered_by_agent_id=$3 RETURNING id,name,verification_status,status,updated_at`,[status,id,auth.agentId]);
  await client.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'business',$3,$4::jsonb)",
   [auth.user.id,status==="verified"?"agent.business_verified":"agent.business_verification_rejected",id,JSON.stringify({agent_id:auth.agentId,business_name:existing.rows[0].name,reason:status==="rejected"?reason:null,verification_status:status})]);
  await client.query("COMMIT");
  return NextResponse.json({business:updated.rows[0]});
 }catch(error){await client.query("ROLLBACK");console.error("Agent business verification failed",error);return NextResponse.json({error:"Could not save the verification decision."},{status:500});}
 finally{client.release();}
}
