import {NextRequest,NextResponse} from "next/server";
import {randomBytes,createHash} from "node:crypto";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";

const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
const weeklyTerms="WEEKLY PERFORMANCE REQUIREMENT\nEvery agent is required to register at least 10 genuine businesses per week, measured Monday to Sunday using Kenya local time. Only complete, non-duplicate registrations count. Failure to meet the target may lead to a documented performance review, support or corrective action, and further action permitted by this agreement and applicable Kenyan law.\n\n";
const fieldPropertyTerms="COMPANY-ISSUED UNIFORMS AND PROPERTY (FIELD AGENTS)\nAll reflective jackets, branded T-shirts and other equipment issued to a field agent remain the property of Biashara Pass Kenya. They may be used only for authorized company activities and must be kept in good condition. Misuse, unauthorized use, deliberate damage or disposal may result in disciplinary action following a fair review. If an item is lost or damaged through the agent's negligence or unauthorized conduct, the agent may be held responsible for its reasonable repair or replacement cost after investigation and a fair opportunity to respond. All issued property must be returned when requested or when the engagement ends, subject to any agreed arrangements.\n\n";
const makeToken=()=>randomBytes(32).toString("hex");
const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
export async function GET(){
 const user=await currentUser();
 if(!user)return fail("Sign in required.",401);
 if(!user.roles.includes("admin"))return fail("Administrator access required.",403);
 try{
  const agents=await db.query("SELECT a.id AS agent_id,u.full_name,u.email,u.phone,a.county,a.town,count(b.id) FILTER(WHERE b.created_at >= (date_trunc('week',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi'))::int AS weekly_registrations FROM agents a JOIN app_users u ON u.id=a.user_id LEFT JOIN businesses b ON b.registered_by_agent_id=a.id WHERE a.status='approved' GROUP BY a.id,u.full_name,u.email,u.phone,a.county,a.town ORDER BY u.full_name");
  const templates=await db.query("SELECT id,name,contract_type,body FROM contract_templates WHERE is_active=true AND contract_type='agent' ORDER BY name");
  return NextResponse.json({agents:agents.rows,templates:templates.rows});
 }catch(e){console.error("Agent contract recipients failed",e);return fail("Could not load active agents.",500);}
}
export async function POST(request:NextRequest){
 const user=await currentUser();
 if(!user)return fail("Sign in required.",401);
 if(!user.roles.includes("admin"))return fail("Administrator access required.",403);
 let body:Record<string,unknown>;
 try{body=await request.json();}catch{return fail("Submit valid contract details.");}
 const ids=Array.isArray(body.agent_ids)?Array.from(new Set(body.agent_ids.map(v=>String(v)))).slice(0,200):[];
 const templateId=String(body.template_id||"");
 if(!ids.length)return fail("Select at least one active agent.");
 if(ids.some(id=>!/^[0-9a-f-]{36}$/i.test(id)))return fail("One or more selected agent records are invalid.");
 try{
  const template=templateId?await db.query("SELECT id,name,body FROM contract_templates WHERE id=$1 AND contract_type='agent' AND is_active=true",[templateId]):{rows:[],rowCount:0};
  if(templateId&&!template.rowCount)return fail("Choose an active agent contract template.");
  const title=String(body.title||template.rows[0]?.name||"Field Agent Agreement").trim().slice(0,180);
  const source=String(body.body||template.rows[0]?.body||"").trim();
  if(!title||!source)return fail("A contract title and terms are required. Create an active agent template first.");
  const isField=/field/i.test(title+" "+String(template.rows[0]?.name||""));
  let contractBody=source;
  if(!/WEEKLY PERFORMANCE REQUIREMENT/i.test(contractBody))contractBody+="\n\n"+weeklyTerms;
  if(isField&&!/COMPANY-ISSUED UNIFORMS AND PROPERTY/i.test(contractBody))contractBody+="\n\n"+fieldPropertyTerms;
  const selected=await db.query("SELECT a.id AS agent_id,u.full_name,u.email,u.phone FROM agents a JOIN app_users u ON u.id=a.user_id WHERE a.id=ANY($1::uuid[]) AND a.status='approved'",[ids]);
  if(selected.rowCount!==ids.length)return fail("One or more selected agents are no longer active. Refresh the list and try again.",409);
  const client=await db.connect(),created:any[]=[];
  try{
   await client.query("BEGIN");
   for(const a of selected.rows){
    const raw=makeToken(),reference="BP-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+randomBytes(3).toString("hex").toUpperCase();
    const result=await client.query("INSERT INTO contracts(contract_type,template_id,title,body,agent_id,status,created_by_user_id,contract_reference,recipient_name,recipient_email,recipient_phone,recipient_details,invite_token_hash,invite_expires_at,invite_sent_at) VALUES('agent',$1,$2,$3,$4,'sent',$5,$6,$7,$8,$9,$10::jsonb,$11,now()+interval '14 days',now()) RETURNING id,contract_reference,title,recipient_name,recipient_email,invite_expires_at",
     [templateId||null,title,contractBody,a.agent_id,user.id,reference,a.full_name,a.email,a.phone||null,JSON.stringify({recipient_name:a.full_name,recipient_email:a.email,recipient_phone:a.phone||null,dispatch:"existing_active_agent"}),hash(raw)]);
    created.push({...result.rows[0],signing_token:raw,agent_id:a.agent_id});
    await client.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'admin.agent_contract_sent','contract',$2,$3::jsonb)",[user.id,result.rows[0].id,JSON.stringify({agent_id:a.agent_id,contract_reference:reference,recipient_email:a.email})]);
   }
   await client.query("COMMIT");
  }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
  return NextResponse.json({contracts:created},{status:201});
 }catch(e){console.error("Bulk agent contract dispatch failed",e);return fail("Could not create contracts for the selected agents.",500);}
}