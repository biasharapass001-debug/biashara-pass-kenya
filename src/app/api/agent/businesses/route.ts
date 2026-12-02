import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";

export async function POST(request:NextRequest){
 const actor=await currentUser();
 if(!actor)return NextResponse.json({error:"Sign in required"},{status:401});
 const isAdmin=actor.roles.includes("admin");
 if(!isAdmin&&!actor.roles.includes("agent"))return NextResponse.json({error:"Approved field agent or Admin access required."},{status:403});
 let body:Record<string,unknown>;
 try{body=await request.json();}catch{return NextResponse.json({error:"Please submit valid business details."},{status:400});}
 const name=String(body.name||"").trim(),ownerName=String(body.owner_name||"").trim(),email=String(body.email||"").trim().toLowerCase(),password=String(body.password||""),county=String(body.county||"").trim(),town=String(body.town||"").trim(),phone=String(body.phone||"").trim(),address=String(body.address||"").trim(),description=String(body.description||"").trim();
 if(name.length<2||name.length>120||ownerName.length<2||!/^\S+@\S+\.\S+$/.test(email)||password.length<8||!county||!town||phone.length<7)return NextResponse.json({error:"Enter the owner's full name, valid email, initial password (at least 8 characters), business name, phone, county and town."},{status:400});
 const latitude=body.latitude==null||body.latitude===""?null:Number(body.latitude),longitude=body.longitude==null||body.longitude===""?null:Number(body.longitude);
 if((latitude===null)!==(longitude===null)||(latitude!==null&&longitude!==null&&(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)))return NextResponse.json({error:"Enter both valid GPS latitude and longitude, or leave both blank."},{status:400});
 let agentId="";
 if(isAdmin){agentId=String(body.agent_id||"").trim();if(!agentId)return NextResponse.json({error:"Select the approved agent responsible for this registration."},{status:400});}
 else {const a=await db.query("SELECT id FROM agents WHERE user_id=$1 AND status='approved'",[actor.id]);if(!a.rowCount)return NextResponse.json({error:"Your agent account is not approved."},{status:403});agentId=String(a.rows[0].id);}
 const assigned=await db.query("SELECT id FROM agents WHERE id=$1 AND status='approved'",[agentId]);
 if(!assigned.rowCount)return NextResponse.json({error:"Choose an approved field agent."},{status:400});
 const existing=await db.query("SELECT id FROM app_users WHERE lower(email)=lower($1)",[email]);
 if(existing.rowCount)return NextResponse.json({error:"That email already has a Biashara Pass account. Ask the owner to sign in to that account; do not create another one."},{status:409});
 const phoneOwner=await db.query("SELECT id,email FROM app_users WHERE phone=$1 LIMIT 1",[phone]);
 if(phoneOwner.rowCount)return NextResponse.json({error:"This phone number is already attached to another Biashara Pass account. Confirm the owner's correct phone number with them before continuing. No new login has been created."},{status:409});
 const authBase=process.env.NEON_AUTH_BASE_URL;
 if(!authBase)return NextResponse.json({error:"Account creation is temporarily unavailable. Contact the administrator."},{status:500});
 let identity:any;
 try{
  // Recover an auth identity left behind when a previous registration created the login
  // but failed before the matching app_users/business rows were committed.
  const orphan=await db.query('SELECT id,name,email FROM neon_auth."user" WHERE lower(email)=lower($1) LIMIT 1',[email]);
  if(orphan.rowCount){
   identity={id:orphan.rows[0].id,name:orphan.rows[0].name,email:orphan.rows[0].email};
  }else{
   const appOrigin=request.headers.get("origin")||request.nextUrl.origin;
   const response=await fetch(authBase.replace(/\/$/,"")+"/sign-up/email",{method:"POST",headers:{"Content-Type":"application/json",Origin:appOrigin,Referer:appOrigin+"/staff/agent"},body:JSON.stringify({name:ownerName,email,password})});
   const payload=await response.json().catch(()=>({}));
   if(!response.ok||!payload.user?.id){
    const message=String(payload.message||payload.error||payload.code||"").slice(0,240);
    console.error("Business owner Neon Auth signup rejected",{status:response.status,message});
    const duplicate=/already|exist|duplicate/i.test(message);
    const originIssue=/origin|trusted|domain/i.test(message);
    return NextResponse.json({error:duplicate?"This email already has a login. Ask Admin to check whether it is an unfinished registration before retrying.":originIssue?"Neon Auth rejected this app origin. Ask Admin to check the Neon Auth trusted domains.":`Neon Auth could not create the owner login (HTTP ${response.status}). Check the email and password, then try again.`},{status:duplicate?409:502});
   }
   identity=payload.user;
  }
 }catch(error){console.error("Business owner account lookup/creation failed",error);return NextResponse.json({error:"Could not securely prepare the owner account. Contact Admin before retrying."},{status:502});}
 const client=await db.connect();
 try{
  await client.query("BEGIN");
  const owner=await client.query(`INSERT INTO app_users(auth_user_id,email,full_name,phone,status,must_change_password) VALUES($1,$2,$3,$4,'active',true) RETURNING id,email,full_name`,[identity.id,email,ownerName,phone]);
  await client.query("INSERT INTO user_roles(user_id,role) VALUES($1,'customer'),($1,'vendor') ON CONFLICT DO NOTHING",[owner.rows[0].id]);
  const slug=name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,50)||"business";
  const created=await client.query(`INSERT INTO businesses(owner_user_id,name,slug,description,phone,whatsapp_phone,county,town,address,verification_status,status,registered_by_agent_id,registration_type,location)
   VALUES($1,$2,$3||'-'||substr(gen_random_uuid()::text,1,8),$4,$5,$5,$6,$7,$8,'pending','pending',$9,'agent',CASE WHEN $10::double precision IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($11,$10),4326)::geography END)
   RETURNING id,name,county,town,verification_status,status,created_at`,[owner.rows[0].id,name,slug,description.slice(0,3000),phone,county,town,address.slice(0,300),agentId,latitude,longitude]);
  const trialPlan=await client.query("SELECT id FROM plans WHERE is_active=true ORDER BY CASE WHEN name='Business Pass' THEN 0 ELSE 1 END,created_at LIMIT 1");
  if(trialPlan.rowCount){
   await client.query("INSERT INTO subscriptions(business_id,plan_id,status,starts_at,expires_at,is_trial) SELECT $1,$2,'active',now(),TIMESTAMPTZ '2026-12-10 23:59:59 Africa/Nairobi',true WHERE now() <= TIMESTAMPTZ '2026-12-10 23:59:59 Africa/Nairobi'",[created.rows[0].id,trialPlan.rows[0].id]);
  }
  await client.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'business',$3,$4::jsonb)",[actor.id,isAdmin?"admin.agent_business_registered":"agent.business_registered",created.rows[0].id,JSON.stringify({agent_id:agentId,owner_user_id:owner.rows[0].id,owner_email:email,created_by_admin:isAdmin,first_login_password_change_required:true,campaign:"free_registration_trial_until_2026_12_10"})]);
  await client.query("COMMIT");
  return NextResponse.json({business:created.rows[0],owner:{name:ownerName,email},agent_id:agentId,first_login_password_change_required:true},{status:201});
 }catch(error){await client.query("ROLLBACK");console.error("Business registration failed",error);return NextResponse.json({error:"The owner login was created, but the business could not be saved. Contact Admin before retrying with this email."},{status:500});}
 finally{client.release();}
}

export async function GET(){
 const user=await currentUser();
 if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 if(!user.roles.includes("agent"))return NextResponse.json({error:"Agent access required"},{status:403});
 const approval=await db.query("SELECT status FROM agents WHERE user_id=$1 LIMIT 1",[user.id]);
 if(!approval.rowCount||approval.rows[0].status!=="approved")return NextResponse.json({error:"Your field agent account is awaiting administrator approval."},{status:403});
 const r=await db.query(`SELECT b.id,b.name,b.county,b.town,b.verification_status,b.status,b.created_at,u.full_name AS owner_name,u.email AS owner_email,
  (SELECT COALESCE(sum(c.amount_kes),0)::numeric FROM agent_commissions c WHERE c.agent_id=a.id AND c.business_id=b.id AND c.status='paid') AS paid_commission,
  (SELECT COALESCE(sum(c.amount_kes),0)::numeric FROM agent_commissions c WHERE c.agent_id=a.id AND c.business_id=b.id AND c.status IN ('pending','approved')) AS pending_commission
  FROM businesses b JOIN agents a ON a.id=b.registered_by_agent_id LEFT JOIN app_users u ON u.id=b.owner_user_id WHERE a.user_id=$1 ORDER BY b.created_at DESC`,[user.id]);
 const stats=await db.query(`SELECT count(*)::int AS businesses_registered,count(*) FILTER(WHERE b.verification_status='pending')::int AS pending_verification,count(*) FILTER(WHERE b.verification_status='verified')::int AS verified_businesses,(SELECT count(*)::int FROM businesses wb WHERE wb.registered_by_agent_id=a.id AND wb.created_at >= (date_trunc('week',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi')) AS weekly_registrations,
  COALESCE((SELECT sum(amount_kes) FROM agent_commissions WHERE agent_id=a.id AND status='paid'),0)::numeric AS paid_commission,COALESCE((SELECT sum(amount_kes) FROM agent_commissions WHERE agent_id=a.id AND status IN ('pending','approved')),0)::numeric AS pending_commission
  FROM agents a LEFT JOIN businesses b ON b.registered_by_agent_id=a.id WHERE a.user_id=$1 GROUP BY a.id`,[user.id]);
 return NextResponse.json({businesses:r.rows,stats:stats.rows[0]||{}});
}
