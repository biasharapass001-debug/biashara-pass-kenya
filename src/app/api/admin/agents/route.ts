import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});

export async function POST(request:NextRequest){
 const admin=await currentUser();if(!admin)return fail("Sign in required",401);if(!admin.roles.includes("admin"))return fail("Administrator access required",403);
 let body:Record<string,unknown>;try{body=await request.json();}catch{return fail("Submit valid agent details.");}
 const fullName=String(body.full_name||"").trim(),email=String(body.email||"").trim().toLowerCase(),password=String(body.password||""),phone=String(body.phone||"").trim(),county=String(body.county||"").trim(),town=String(body.town||"").trim();
 if(fullName.length<2||!/^\S+@\S+\.\S+$/.test(email)||phone.length<7||!county||!town)return fail("Enter the agent's full name, valid email, phone number, county and town.");
 const existing=await db.query("SELECT id FROM app_users WHERE lower(email)=lower($1)",[email]);
 let userId:string;
 if(existing.rowCount){
  userId=String(existing.rows[0].id);
  await db.query("UPDATE app_users SET full_name=$1,phone=$2 WHERE id=$3",[fullName,phone,userId]);
 }else{
  if(password.length<8)return fail("For a new agent account, enter an initial password of at least 8 characters.");
  const authBase=process.env.NEON_AUTH_BASE_URL;if(!authBase)return fail("Secure account creation is not configured. Contact the administrator.",500);
  let identity:any;
  try{const appOrigin=request.headers.get("origin")||request.nextUrl.origin;const response=await fetch(authBase.replace(/\/$/,"")+"/sign-up/email",{method:"POST",headers:{"Content-Type":"application/json","Origin":appOrigin,"Referer":appOrigin+"/staff/admin"},body:JSON.stringify({name:fullName,email,password})});const payload=await response.json().catch(()=>({}));if(!response.ok||!payload.user?.id){const authMessage=typeof payload.message==="string"?payload.message:typeof payload.error==="string"?payload.error:"";console.error("Agent auth signup rejected",{status:response.status,message:authMessage});return fail(authMessage?("Neon Auth: "+authMessage):("Neon Auth rejected agent account creation (HTTP "+response.status+"). Check the email, password and Auth trusted origins."),409);}identity=payload.user;}
  catch(error){console.error("Agent auth account creation failed",error);return fail("Could not reach the secure account service. Please try again.",502);}
  const inserted=await db.query("INSERT INTO app_users(auth_user_id,email,full_name,phone,status,must_change_password) VALUES($1,$2,$3,$4,'active',true) RETURNING id",[identity.id,email,fullName,phone]);userId=String(inserted.rows[0].id);
 }
 await db.query("INSERT INTO user_roles(user_id,role) VALUES($1,'agent') ON CONFLICT DO NOTHING",[userId]);
 const result=await db.query("INSERT INTO agents(user_id,status,county,town) VALUES($1,'pending',$2,$3) ON CONFLICT(user_id) DO UPDATE SET county=EXCLUDED.county,town=EXCLUDED.town RETURNING *",[userId,county,town]);
 await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'agent.provisioned','agent',$2,$3)",[admin.id,result.rows[0].id,JSON.stringify({email,full_name:fullName,phone,county,town})]);
 return NextResponse.json({agent:result.rows[0],created_login:!existing.rowCount,initial_password_change_required:!existing.rowCount},{status:201});
}

export async function GET(){
 const admin=await currentUser();if(!admin)return fail("Sign in required",401);if(!admin.roles.includes("admin"))return fail("Administrator access required",403);
 const r=await db.query(`SELECT a.id,a.status,a.county,a.town,a.created_at,u.full_name,u.email,u.phone,
  (SELECT count(*)::int FROM businesses b WHERE b.registered_by_agent_id=a.id) AS businesses_registered,
  (SELECT COALESCE(sum(c.amount_kes),0)::numeric FROM agent_commissions c WHERE c.agent_id=a.id AND c.status='paid') AS paid_commission,
  (SELECT COALESCE(sum(c.amount_kes),0)::numeric FROM agent_commissions c WHERE c.agent_id=a.id AND c.status IN ('pending','approved')) AS pending_commission
  FROM agents a JOIN app_users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 100`);
 return NextResponse.json({agents:r.rows});
}

export async function PATCH(request:NextRequest){
 const admin=await currentUser();if(!admin)return fail("Sign in required",401);if(!admin.roles.includes("admin"))return fail("Administrator access required",403);
 const body=await request.json(),id=String(body.agent_id||""),status=String(body.status||"");
 if(!id||!["approved","suspended","pending"].includes(status))return fail("Invalid agent update.");
 const r=await db.query("UPDATE agents SET status=$1 WHERE id=$2 RETURNING id,status,user_id",[status,id]);if(!r.rowCount)return fail("Agent not found.",404);
 await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'agent',$3,$4)",[admin.id,"agent."+status,id,JSON.stringify({status})]);
 return NextResponse.json({agent:r.rows[0]});
}
