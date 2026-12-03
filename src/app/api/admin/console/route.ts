import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
import {createHash,randomBytes} from "node:crypto";

async function adminUser(){const user=await currentUser();if(!user)return {error:"Sign in required",status:401 as const};if(!user.roles.includes("admin"))return {error:"Administrator access required",status:403 as const};return {user};}
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});

export async function GET(){
 const auth=await adminUser();if("error" in auth)return fail(auth.error ?? "Administrator access required",auth.status ?? 401);
 try{
  const queries=await Promise.all([
   db.query(`SELECT (SELECT count(*)::int FROM app_users) AS customers,
    (SELECT count(*)::int FROM businesses) AS businesses,
    (SELECT count(*)::int FROM businesses WHERE verification_status='pending') AS pending_businesses,
    (SELECT count(*)::int FROM businesses WHERE status='active') AS active_businesses,
    (SELECT count(*)::int FROM agents) AS agents,
    (SELECT count(*)::int FROM products WHERE status NOT IN ('removed','deleted')) AS products,
    (SELECT count(*)::int FROM reports WHERE status='open') AS open_reports,
    (SELECT COALESCE(sum(amount_kes),0)::numeric AS revenue FROM payments WHERE lower(status) IN ('paid','success','completed')) AS revenue,
    (SELECT count(*)::int FROM subscriptions WHERE status='active' AND expires_at>now()) AS active_subscriptions,
    (SELECT count(*)::int FROM subscriptions WHERE status='active' AND is_trial=true AND expires_at>now()) AS active_trials,
    (SELECT count(*)::int FROM payments WHERE lower(status) IN ('pending','processing')) AS pending_payments,
    (SELECT count(*)::int FROM subscriptions WHERE expires_at<now()) AS expired_subscriptions,
    (SELECT count(*)::int FROM subscriptions WHERE expires_at BETWEEN now() AND now()+interval '7 days' AND status='active') AS expiring_soon,
    (SELECT count(*)::int FROM businesses WHERE created_at>now()-interval '30 days') AS new_businesses_30d`),
   db.query(`SELECT b.id,b.name,b.phone,b.county,b.town,b.address,b.status,b.verification_status,b.created_at,u.full_name AS owner_name,u.email AS owner_email,
    s.status AS subscription_status,s.expires_at,s.is_trial AS subscription_is_trial,p.name AS plan_name,s.plan_id,b.suspension_reason,b.registration_type,b.registered_by_agent_id,(SELECT au.full_name FROM agents ag JOIN app_users au ON au.id=ag.user_id WHERE ag.id=b.registered_by_agent_id) AS registered_agent_name,EXISTS(SELECT 1 FROM subscriptions sx WHERE sx.business_id=b.id AND sx.status='active' AND sx.expires_at>now()) AS subscription_active
    FROM businesses b LEFT JOIN app_users u ON u.id=b.owner_user_id
    LEFT JOIN LATERAL (SELECT * FROM subscriptions WHERE business_id=b.id ORDER BY created_at DESC LIMIT 1) s ON true
    LEFT JOIN plans p ON p.id=s.plan_id ORDER BY b.created_at DESC LIMIT 150`),
   db.query(`SELECT b.id,b.name,b.phone,b.county,b.town,b.address,b.status,b.verification_status,b.created_at,u.full_name AS owner_name,u.email AS owner_email,
    s.status AS subscription_status,s.expires_at,s.is_trial AS subscription_is_trial,p.name AS plan_name,s.plan_id,b.suspension_reason,
    EXISTS(SELECT 1 FROM subscriptions sx WHERE sx.business_id=b.id AND sx.status='active' AND sx.expires_at>now()) AS subscription_active,
    lp.status AS last_payment_status,lp.amount_kes AS last_payment_amount,lp.created_at AS last_payment_at
    FROM businesses b LEFT JOIN app_users u ON u.id=b.owner_user_id
    LEFT JOIN LATERAL (SELECT * FROM subscriptions WHERE business_id=b.id ORDER BY created_at DESC LIMIT 1) s ON true
    LEFT JOIN plans p ON p.id=s.plan_id
    LEFT JOIN LATERAL (SELECT status,amount_kes,created_at FROM payments WHERE business_id=b.id ORDER BY created_at DESC LIMIT 1) lp ON true
    WHERE NOT EXISTS(SELECT 1 FROM subscriptions sx WHERE sx.business_id=b.id AND sx.status='active' AND sx.expires_at>now())
    ORDER BY b.created_at DESC LIMIT 500`),
   db.query(`SELECT u.id,u.full_name,u.email,u.phone,u.status,u.created_at,COALESCE(array_agg(DISTINCT ur.role) FILTER(WHERE ur.role IS NOT NULL),'{}') AS roles
    FROM app_users u LEFT JOIN user_roles ur ON ur.user_id=u.id GROUP BY u.id ORDER BY u.created_at DESC LIMIT 150`),
   db.query(`SELECT p.id,p.title,p.price_kes,p.status,p.created_at,b.name AS business_name FROM products p JOIN businesses b ON b.id=p.business_id ORDER BY p.created_at DESC LIMIT 150`),
   db.query(`SELECT s.id,s.name,s.price_from_kes,s.status,s.created_at,b.name AS business_name FROM services s JOIN businesses b ON b.id=s.business_id ORDER BY s.created_at DESC LIMIT 100`),
   db.query(`SELECT p.id,p.business_id,b.name AS business_name,u.full_name AS owner_name,u.email AS owner_email,b.phone AS business_phone,p.amount_kes,p.phone AS payer_phone,p.provider,p.provider_reference,p.checkout_request_id,p.merchant_request_id,p.account_reference,p.result_code,p.result_description,p.status,p.created_at,s.status AS subscription_status,s.starts_at AS subscription_starts_at,s.expires_at AS subscription_expires_at FROM payments p LEFT JOIN businesses b ON b.id=p.business_id LEFT JOIN app_users u ON u.id=b.owner_user_id LEFT JOIN subscriptions s ON s.id=p.subscription_id ORDER BY p.created_at DESC LIMIT 500`),
   db.query(`SELECT p.id,p.name,p.price_kes,p.duration_days,p.product_limit,p.is_active,p.created_at,(SELECT count(*)::int FROM subscriptions s WHERE s.plan_id=p.id) AS subscriptions FROM plans p ORDER BY p.price_kes`),
   db.query(`SELECT id,code,discount_type,discount_value,max_redemptions,redeemed_count,starts_at,ends_at,is_active FROM promo_codes ORDER BY created_at DESC LIMIT 100`),
   db.query(`SELECT a.id,a.status,a.county,a.town,a.created_at,u.full_name,u.email,u.phone,
    (SELECT count(*)::int FROM businesses b WHERE b.registered_by_agent_id=a.id) AS businesses_registered,\n    (SELECT count(*)::int FROM businesses wb WHERE wb.registered_by_agent_id=a.id AND wb.created_at >= (date_trunc('week',now() AT TIME ZONE 'Africa/Nairobi') AT TIME ZONE 'Africa/Nairobi')) AS weekly_registrations,
    (SELECT COALESCE(sum(amount_kes),0)::numeric FROM agent_commissions c WHERE c.agent_id=a.id AND c.status='paid') AS paid_commission,
    (SELECT COALESCE(sum(amount_kes),0)::numeric FROM agent_commissions c WHERE c.agent_id=a.id AND c.status IN ('pending','approved')) AS pending_commission
    FROM agents a JOIN app_users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 100`),
   db.query(`SELECT c.id,c.agent_id,c.business_id,c.amount_kes,c.status,c.created_at,u.full_name AS agent_name,b.name AS business_name FROM agent_commissions c LEFT JOIN agents a ON a.id=c.agent_id LEFT JOIN app_users u ON u.id=a.user_id LEFT JOIN businesses b ON b.id=c.business_id ORDER BY c.created_at DESC LIMIT 150`),
   db.query(`SELECT p.id,p.agent_id,p.amount_kes,p.payout_reference,p.status,p.created_at,p.paid_at,u.full_name AS agent_name FROM commission_payouts p LEFT JOIN agents a ON a.id=p.agent_id LEFT JOIN app_users u ON u.id=a.user_id ORDER BY p.created_at DESC LIMIT 100`),
   db.query(`SELECT c.id,c.contract_reference,c.contract_type,c.title,c.status,c.recipient_name,c.recipient_email,c.agent_signed_at,c.director_signed_at,c.stamp_applied_at,c.created_at,c.signed_at,u.full_name AS agent_name,b.name AS business_name FROM contracts c LEFT JOIN agents a ON a.id=c.agent_id LEFT JOIN app_users u ON u.id=a.user_id LEFT JOIN businesses b ON b.id=c.business_id ORDER BY c.created_at DESC LIMIT 100`),
   db.query(`SELECT id,name,contract_type,body,is_active,created_at FROM contract_templates ORDER BY created_at DESC LIMIT 100`),
   db.query(`SELECT r.id,r.target_type,r.target_id,r.reason,r.details,r.status,r.created_at,u.full_name AS reporter_name FROM reports r LEFT JOIN app_users u ON u.id=r.reporter_user_id ORDER BY CASE WHEN r.status='open' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 150`),
   db.query(`SELECT id,name,slug,is_active,sort_order FROM categories ORDER BY sort_order,name LIMIT 150`),
   db.query(`SELECT key,value,updated_at FROM settings ORDER BY key LIMIT 150`),
   db.query(`SELECT l.id,l.actor_user_id,l.action,l.entity_type,l.entity_id,l.metadata,l.created_at,u.full_name AS actor_name,u.email AS actor_email FROM audit_logs l LEFT JOIN app_users u ON u.id=l.actor_user_id ORDER BY l.created_at DESC LIMIT 150`),
   db.query(`SELECT r.id,r.rating,r.comment,r.status,r.created_at,b.name AS business_name,u.full_name AS customer_name FROM reviews r LEFT JOIN businesses b ON b.id=r.business_id LEFT JOIN app_users u ON u.id=r.customer_user_id ORDER BY r.created_at DESC LIMIT 100`),
   db.query(`SELECT c.id,c.business_id,b.name AS business_name,c.created_at,
    (SELECT count(*)::int FROM messages m WHERE m.conversation_id=c.id) AS message_count,
    (SELECT max(created_at) FROM messages m WHERE m.conversation_id=c.id) AS last_message_at
    FROM conversations c JOIN businesses b ON b.id=c.business_id
    WHERE EXISTS (SELECT 1 FROM reports r WHERE r.target_id=c.id AND r.target_type IN ('chat','conversation'))
    ORDER BY c.created_at DESC LIMIT 50`),
   db.query(`SELECT id,name,price_kes,duration_days,product_limit,is_active FROM plans WHERE is_active=true ORDER BY price_kes`),
   db.query(`SELECT to_char(date_trunc('month',created_at),'Mon YYYY') AS month,COALESCE(sum(amount_kes),0)::numeric AS revenue,count(*)::int AS transactions FROM payments WHERE lower(status) IN ('paid','success','completed') AND created_at>=now()-interval '12 months' GROUP BY date_trunc('month',created_at) ORDER BY date_trunc('month',created_at)`),
   db.query(`SELECT u.full_name,u.email,(SELECT count(*)::int FROM businesses b WHERE b.registered_by_agent_id=a.id) AS businesses_registered,(SELECT COALESCE(sum(c.amount_kes),0)::numeric FROM agent_commissions c WHERE c.agent_id=a.id) AS commission FROM agents a JOIN app_users u ON u.id=a.user_id ORDER BY businesses_registered DESC LIMIT 10`),
   db.query(`SELECT c.name,count(p.id)::int AS listings FROM categories c LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id ORDER BY listings DESC LIMIT 10`),
   db.query(`SELECT id,name,town,county,ST_Y(location::geometry) AS lat,ST_X(location::geometry) AS lng FROM businesses WHERE location IS NOT NULL ORDER BY created_at DESC LIMIT 200`)
  ]);
  const keys=["stats","businesses","unpaidBusinesses","users","products","services","payments","plans","promos","agents","commissions","payouts","contracts","templates","reports","categories","settings","auditLogs","reviews","reportedChats","activePlans","monthlyRevenue","topAgents","topCategories","businessMap"];
  const data:Record<string,unknown>={};queries.forEach((q,i)=>data[keys[i]]=i===0?q.rows[0]:q.rows);
  return NextResponse.json(data);
 }catch(e){console.error("Admin console load failed",e);return fail("Could not load the admin workspace. Check database schema and try again.",500);}
}

export async function POST(request:NextRequest){
 const auth=await adminUser();if("error" in auth)return fail(auth.error ?? "Administrator access required",auth.status ?? 401);
 let action="";
 try{
  const body=await request.json();action=String(body.action||"");
  let result;
  if(action==="plan_create"||action==="plan_update"){
   const {id,name,price_kes,duration_days,product_limit,is_active=true}=body;
   if(!String(name||"").trim()||Number(price_kes)<0||Number(duration_days)<1||Number(product_limit)<1)return fail("Enter a plan name, valid price, duration and product limit.");
   if(action==="plan_create")result=await db.query("INSERT INTO plans(name,price_kes,duration_days,product_limit,is_active) VALUES($1,$2,$3,$4,$5) RETURNING *",[String(name).trim(),price_kes,duration_days,product_limit,Boolean(is_active)]);
   else result=await db.query("UPDATE plans SET name=$1,price_kes=$2,duration_days=$3,product_limit=$4,is_active=$5 WHERE id=$6 RETURNING *",[String(name).trim(),price_kes,duration_days,product_limit,Boolean(is_active),id]);
  }else if(action==="promo_create"){
   const {code,discount_type,discount_value,max_redemptions,ends_at}=body;
   if(!String(code||"").trim()||!["percent","fixed"].includes(discount_type)||Number(discount_value)<=0)return fail("Enter a code and valid discount.");
   result=await db.query("INSERT INTO promo_codes(code,discount_type,discount_value,max_redemptions,ends_at,is_active) VALUES($1,$2,$3,$4,$5,true) RETURNING *",[String(code).trim().toUpperCase(),discount_type,discount_value,max_redemptions?Number(max_redemptions):null,ends_at||null]);
  }else if(action==="category_create"){
   const name=String(body.name||"").trim(),slug=String(body.slug||name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""));
   if(!name||!slug)return fail("Category name is required.");
   result=await db.query("INSERT INTO categories(name,slug,is_active,sort_order) VALUES($1,$2,true,COALESCE((SELECT max(sort_order)+1 FROM categories),1)) RETURNING *",[name,slug]);
  }else if(action==="contract_create"){
   const {contract_type,title,body:contractBody,agent_id,business_id,template_id,recipient_name,recipient_email,recipient_phone}=body;
   if(!["agent","business"].includes(contract_type)||!String(title||"").trim()||!String(contractBody||"").trim()||String(recipient_name||"").trim().length<2)return fail("Choose a contract type, title, terms and the recipient’s full name.");
   let selectedTemplateName="";if(template_id){const template=await db.query("SELECT id,contract_type,name FROM contract_templates WHERE id=$1 AND is_active=true",[template_id]);if(!template.rowCount||template.rows[0].contract_type!==contract_type)return fail("Choose an active template matching the contract type.");selectedTemplateName=String(template.rows[0].name||"");}let finalContractBody=String(contractBody);if(contract_type==="agent"&&!/WEEKLY PERFORMANCE REQUIREMENT/i.test(finalContractBody))finalContractBody+="\n\nWEEKLY PERFORMANCE REQUIREMENT\nEvery agent is required to register at least 10 genuine businesses per week, measured Monday to Sunday using Kenya local time. Only complete, non-duplicate registrations count. Failure to meet the target may lead to a documented performance review, support or corrective action, and further action permitted by this agreement and applicable Kenyan law.\n";if(contract_type==="agent"&&/field/i.test(String(title)+" "+selectedTemplateName)&&!/COMPANY-ISSUED UNIFORMS AND PROPERTY/i.test(finalContractBody))finalContractBody+="\n\nCOMPANY-ISSUED UNIFORMS AND PROPERTY (FIELD AGENTS)\nAll reflective jackets, branded T-shirts and other equipment issued to a field agent remain the property of Biashara Pass Kenya. They may be used only for authorized company activities and must be kept in good condition. Misuse, unauthorized use, deliberate damage or disposal may result in disciplinary action following a fair review. If an item is lost or damaged through the agent’s negligence or unauthorized conduct, the agent may be held responsible for its reasonable repair or replacement cost after investigation and a fair opportunity to respond. All issued property must be returned when requested or when the engagement ends, subject to any agreed arrangements.\n";
   const reference="BP-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+randomBytes(3).toString("hex").toUpperCase();
   const signingToken=randomBytes(32).toString("hex");
   const signingTokenHash=createHash("sha256").update(signingToken).digest("hex");
   const client=await db.connect();
   try{
    await client.query("BEGIN");
    const inserted=await client.query("INSERT INTO contracts(contract_type,template_id,title,body,agent_id,business_id,status,created_by_user_id,contract_reference,recipient_name,recipient_email,recipient_phone,recipient_details) VALUES($1,$2,$3,$4,$5,$6,'draft',$7,$8,$9,$10,$11,$12::jsonb) RETURNING id",[contract_type,template_id||null,String(title).trim(),finalContractBody,agent_id||null,business_id||null,auth.user.id,reference,String(recipient_name||"").trim(),String(recipient_email||"").trim()||null,String(recipient_phone||"").trim()||null,JSON.stringify({recipient_name:String(recipient_name||"").trim(),recipient_email:String(recipient_email||"").trim(),recipient_phone:String(recipient_phone||"").trim()})]);
    result=await client.query("UPDATE contracts SET status='sent',invite_token_hash=$1,invite_expires_at=now()+interval '14 days',invite_sent_at=now(),updated_at=now() WHERE id=$2 RETURNING *",[signingTokenHash,inserted.rows[0].id]);
    await client.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,$3,$4,$5::jsonb)",[auth.user.id,"admin.contract_create","contract",result.rows[0].id,JSON.stringify({action,contract_reference:reference,signing_link_generated:true})]);
    await client.query("COMMIT");
    result.rows[0].signing_token=signingToken;
   }catch(error){
    try{await client.query("ROLLBACK");}catch{}
    throw error;
   }finally{client.release();}  }else if(action==="template_create"){
   const {name,contract_type,body:templateBody}=body;
   if(!String(name||"").trim()||!["agent","business"].includes(contract_type)||!String(templateBody||"").trim())return fail("Template name, type and terms are required.");
   result=await db.query("INSERT INTO contract_templates(name,contract_type,body,is_active) VALUES($1,$2,$3,true) RETURNING *",[String(name).trim(),contract_type,String(templateBody)]);
  }else if(action==="setting_save"){
   const key=String(body.key||"").trim();if(!key)return fail("Setting key is required.");
   result=await db.query("INSERT INTO settings(key,value,updated_at) VALUES($1,$2::jsonb,now()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now() RETURNING *",[key,JSON.stringify(body.value??"")]);
  }else return fail("Unknown admin action.");
  if(!result?.rowCount)return fail("The requested record could not be found.",404);
  if(action!=="contract_create")await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,$3,$4,$5::jsonb)",[auth.user.id,"admin."+action,action.split("_")[0],result.rows[0].id||null,JSON.stringify({action})]);
  return NextResponse.json({record:result.rows[0]},{status:201});
 }catch(e){console.error("Admin create failed",e);const detail=e instanceof Error?e.message:"Unknown database error";return fail(action==="contract_create"?`Could not save contract: ${detail}`:"Could not save this item. Check for duplicate codes or invalid values.",500);}
}

export async function PATCH(request:NextRequest){
 const auth=await adminUser();if("error" in auth)return fail(auth.error ?? "Administrator access required",auth.status ?? 401);
 try{
  const body=await request.json(),action=String(body.action||""),id=String(body.id||""),status=String(body.status||"");
  if(!id)return fail("Record ID is required.");
  let result;
  switch(action){
   case "user_role":
    if(!["admin","vendor","customer","agent","remove_admin"].includes(status))return fail("Invalid role change.");
    if(status==="remove_admin"){
     const count=await db.query("SELECT count(*)::int AS n FROM user_roles WHERE role=$1",["admin"]);
     if(Number(count.rows[0].n)<=1)return fail("The last administrator cannot be removed.",409);
     result=await db.query("DELETE FROM user_roles WHERE user_id=$1 AND role=$2 RETURNING user_id",[id,"admin"]);
    }else result=await db.query("INSERT INTO user_roles(user_id,role) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING user_id,role",[id,status]);
    break;
   case "agent_status":
    if(!["approved","suspended","pending"].includes(status))return fail("Invalid agent status.");
    result=await db.query("UPDATE agents SET status=$1 WHERE id=$2 RETURNING id,status",[status,id]);break;
   case "business_registration_type":{
    const type=String(body.registration_type||"");
    const agentId=String(body.agent_id||"");
    if(!["direct","agent"].includes(type))return fail("Choose Direct or Agent Registered.");
    const paid=await db.query("SELECT EXISTS(SELECT 1 FROM payments WHERE business_id=$1 AND status='success') AS has_paid",[id]);
    if(paid.rows[0].has_paid)return fail("Registration type is locked after the first successful payment. Contact support for a correction.",409);
    if(type==="agent"){
     if(!agentId)return fail("Select the agent who registered this business.");
     const agent=await db.query("SELECT id FROM agents WHERE id=$1 AND status='approved'",[agentId]);
     if(!agent.rowCount)return fail("Choose an approved agent.",400);
    }
    result=await db.query("UPDATE businesses SET registration_type=$1,registered_by_agent_id=$2,updated_at=now() WHERE id=$3 RETURNING id,registration_type,registered_by_agent_id",[type,type==="agent"?agentId:null,id]);
    break;
   }
   case "business_status":
    if(status!=="suspended"&&status!=="hidden")return fail("Use payment approval to activate a business.");
    result=await db.query("UPDATE businesses SET status=$1,suspension_reason=$2,suspended_at=CASE WHEN $1='suspended' THEN now() ELSE suspended_at END,suspended_by_user_id=CASE WHEN $1='suspended' THEN $3 ELSE suspended_by_user_id END,updated_at=now() WHERE id=$4 RETURNING id,status,suspension_reason",[status,String(body.reason||"Suspended by Admin").slice(0,1000),auth.user.id,id]);break;
   case "business_unsuspend":
    result=await db.query("UPDATE businesses b SET status=CASE WHEN b.verification_status='verified' AND EXISTS(SELECT 1 FROM subscriptions s WHERE s.business_id=b.id AND s.status='active' AND s.expires_at>now()) THEN 'active' ELSE 'pending' END,suspension_reason=NULL,suspended_at=NULL,suspended_by_user_id=NULL,updated_at=now() WHERE b.id=$1 AND b.status='suspended' RETURNING id,status",[id]);break;
   case "business_approve_paid":{
    const planId=String(body.plan_id||""),amount=Number(body.amount_kes),method=String(body.payment_method||"").toLowerCase();
    const paymentReference=String(body.payment_reference||"").trim().slice(0,180);
    const paymentNotes=String(body.payment_notes||"").trim().slice(0,1000);
    if(!Number.isFinite(amount)||amount<=0)return fail("Enter the amount actually received in KES.");
    if(!["mpesa","cash","bank","other"].includes(method))return fail("Choose how the payment was received.");
    const client=await db.connect();
    try{
     await client.query("BEGIN");
     const business=await client.query("SELECT id,name,status,verification_status,registration_type,registered_by_agent_id FROM businesses WHERE id=$1 FOR UPDATE",[id]);
     if(!business.rowCount){await client.query("ROLLBACK");return fail("Business not found.",404);}
     if(business.rows[0].status==="suspended"){await client.query("ROLLBACK");return fail("This shop is suspended. Resolve the suspension before re-approval.",409);}
     if(business.rows[0].verification_status!=="verified"){await client.query("ROLLBACK");return fail("Verify the physical business first, then confirm its subscription payment.",409);}
     const plan=await client.query("SELECT id,name,price_kes,duration_days FROM plans WHERE id=$1 AND is_active=true",[planId]);
     if(!plan.rowCount){await client.query("ROLLBACK");return fail("Choose an active subscription plan.",400);}
     const renewal=await client.query("SELECT COALESCE(MAX(expires_at),now()) AS starts_at FROM subscriptions WHERE business_id=$1 AND status='active' AND expires_at>now()",[id]);
     const startsAt=renewal.rows[0].starts_at;
     await client.query("UPDATE subscriptions SET status='expired' WHERE business_id=$1 AND status='active'",[id]);
     const sub=await client.query("INSERT INTO subscriptions(business_id,plan_id,status,starts_at,expires_at) VALUES($1,$2,'active',$3::timestamptz,$3::timestamptz + ($4::int * interval '1 day')) RETURNING id,starts_at,expires_at",[id,planId,startsAt,plan.rows[0].duration_days]);
     const reference=paymentReference||"ADMIN-"+crypto.randomUUID();
     await client.query("INSERT INTO payments(business_id,subscription_id,provider,amount_kes,status,provider_reference) VALUES($1,$2,$3,$4,'success',$5)",[id,sub.rows[0].id,"manual_"+method,amount,reference]);
     if(business.rows[0].registration_type==="agent"&&business.rows[0].registered_by_agent_id){
      await client.query("INSERT INTO agent_commissions(agent_id,business_id,subscription_id,amount_kes,status) VALUES($1,$2,$3,1000,'pending') ON CONFLICT (business_id) WHERE status <> 'rejected' DO NOTHING",[business.rows[0].registered_by_agent_id,id,sub.rows[0].id]);
     }
     result=await client.query("UPDATE businesses SET status='active',suspension_reason=NULL,suspended_at=NULL,suspended_by_user_id=NULL,updated_at=now() WHERE id=$1 RETURNING id,status,verification_status",[id]);
     await client.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'admin.business_approve_paid','business',$2,$3::jsonb)",[auth.user.id,id,JSON.stringify({plan_id:planId,plan_name:plan.rows[0].name,plan_price_kes:plan.rows[0].price_kes,amount_received_kes:amount,payment_method:method,payment_reference:reference,payment_notes:paymentNotes,subscription_id:sub.rows[0].id,starts_at:sub.rows[0].starts_at,expires_at:sub.rows[0].expires_at,provider:"manual_"+method})]);
     await client.query("COMMIT");
    }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    break;
   }
   case "business_verification":
    if(!["verified","rejected","pending"].includes(status))return fail("Invalid verification status.");
    result=await db.query("UPDATE businesses SET verification_status=$1,status=CASE WHEN $1='rejected' THEN 'hidden' WHEN $1='pending' AND status='hidden' THEN 'pending' ELSE status END,updated_at=now() WHERE id=$2 RETURNING id,verification_status,status",[status,id]);break;
   case "user_status":
    if(!["active","suspended","disabled"].includes(status))return fail("Invalid user status.");
    result=await db.query("UPDATE app_users SET status=$1,updated_at=now() WHERE id=$2 RETURNING id,status",[status,id]);break;
   case "listing_status":
    if(!["active","draft","removed","hidden"].includes(status))return fail("Invalid listing status.");
    result=await db.query("UPDATE products SET status=$1,updated_at=now() WHERE id=$2 RETURNING id,status",[status,id]);break;
   case "service_status":
    if(!["active","draft","removed","hidden"].includes(status))return fail("Invalid service status.");
    result=await db.query("UPDATE services SET status=$1 WHERE id=$2 RETURNING id,status",[status,id]);break;
   case "plan_status":
    result=await db.query("UPDATE plans SET is_active=$1 WHERE id=$2 RETURNING id,is_active",[status==="active",id]);break;
   case "promo_status":
    result=await db.query("UPDATE promo_codes SET is_active=$1 WHERE id=$2 RETURNING id,is_active",[status==="active",id]);break;
   case "commission_status":
    if(!["pending","approved","paid","rejected"].includes(status))return fail("Invalid commission status.");
    result=await db.query("UPDATE agent_commissions SET status=$1 WHERE id=$2 RETURNING id,status",[status,id]);break;
   case "payout_status":
    if(!["pending","approved","paid","rejected"].includes(status))return fail("Invalid payout status.");
    result=await db.query("UPDATE commission_payouts SET status=$1,paid_at=CASE WHEN $1='paid' THEN now() ELSE paid_at END WHERE id=$2 RETURNING id,status,paid_at",[status,id]);break;
   case "contract_send": {
    const contract=await db.query("SELECT id,status,recipient_name,recipient_email,recipient_phone FROM contracts WHERE id=$1",[id]);
    if(!contract.rowCount)return fail("Contract not found.",404);
    if(["director_signed","signed","completed","void","rejected"].includes(contract.rows[0].status))return fail("This contract can no longer be sent for recipient signature.",409);
    if(!contract.rows[0].recipient_name)return fail("Add the recipient's full name before creating a signing link.");
    const token=randomBytes(32).toString("hex");
    const tokenHash=createHash("sha256").update(token).digest("hex");
    result=await db.query("UPDATE contracts SET status='sent',invite_token_hash=$1,invite_expires_at=now()+interval '14 days',invite_sent_at=now(),updated_at=now() WHERE id=$2 RETURNING id,status,contract_reference,recipient_name,recipient_email,recipient_phone,invite_expires_at",[tokenHash,id]);
    result.rows[0].signing_token=token;
    break;
   }
   case "contract_director_sign": {
    const signatureData=String(body.signature_data||"");
    if(!signatureData.startsWith("data:image/png;base64,")||!/^[A-Za-z0-9+/=]+$/.test(signatureData.slice(22))||signatureData.length>700000)return fail("A valid Director signature image is required (maximum 500 KB).");
    const client=await db.connect();
    try{
     await client.query("BEGIN");
     const existing=await client.query("SELECT id,status,agent_signed_at,director_signed_at FROM contracts WHERE id=$1 FOR UPDATE",[id]);
     if(!existing.rowCount){await client.query("ROLLBACK");return fail("Contract not found.",404);}
     if(!existing.rows[0].agent_signed_at||!["sent","agent_signed","awaiting_admin","signed"].includes(existing.rows[0].status)){await client.query("ROLLBACK");return fail("The recipient must sign and submit the contract before the Director can sign it.",409);}
     if(existing.rows[0].director_signed_at){await client.query("ROLLBACK");return fail("This contract has already been signed by the Director.",409);}
     const signed=await client.query("UPDATE contracts SET director_signature_key=$1,director_signed_by_user_id=$2,director_signed_at=now(),status='director_signed',updated_at=now() WHERE id=$3 AND director_signed_at IS NULL RETURNING id,status,director_signed_at",[signatureData,auth.user.id,id]);
     if(!signed.rowCount)throw new Error("The Director signature could not be saved.");
     const signedAt=new Date(signed.rows[0].director_signed_at);
     const stampDate=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Nairobi",day:"2-digit",month:"2-digit",year:"numeric"}).format(signedAt);
     const stampSvg=`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><ellipse cx="320" cy="210" rx="290" ry="180" fill="none" stroke="#24599a" stroke-width="12"/><ellipse cx="320" cy="210" rx="270" ry="160" fill="none" stroke="#24599a" stroke-width="4"/><text x="320" y="125" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="bold" letter-spacing="3" fill="#24599a">BIASHARA PASS</text><text x="320" y="175" text-anchor="middle" font-family="Arial,sans-serif" font-size="28" font-weight="bold" letter-spacing="5" fill="#24599a">KENYA</text><path d="M110 205H530" stroke="#24599a" stroke-width="4"/><text x="320" y="260" text-anchor="middle" font-family="Arial,sans-serif" font-size="36" font-weight="bold" fill="#24599a">OFFICIAL COMPANY STAMP</text><text x="320" y="315" text-anchor="middle" font-family="Arial,sans-serif" font-size="27" font-weight="bold" fill="#24599a">DATE: ${stampDate}</text></svg>`;
     const stampData="data:image/svg+xml,"+encodeURIComponent(stampSvg);
     result=await client.query("UPDATE contracts SET company_stamp_key=$1,stamp_applied_at=director_signed_at WHERE id=$2 RETURNING id,status,director_signed_at,stamp_applied_at,company_stamp_key",[stampData,id]);
     await client.query("COMMIT");
    }catch(error){try{await client.query("ROLLBACK");}catch{}throw error;}
    finally{client.release();}
    break;
   }
   case "contract_status":
    if(!["draft","sent","agent_signed","awaiting_admin","director_signed","signed","completed","rejected","expired","void"].includes(status))return fail("Invalid contract status.");
    result=await db.query("UPDATE contracts SET status=$1,updated_at=now() WHERE id=$2 RETURNING id,status",[status,id]);break;
   case "template_status":
    result=await db.query("UPDATE contract_templates SET is_active=$1 WHERE id=$2 RETURNING id,is_active",[status==="active",id]);break;
   case "report_status":
    if(!["open","reviewing","resolved","dismissed"].includes(status))return fail("Invalid report status.");
    result=await db.query("UPDATE reports SET status=$1 WHERE id=$2 RETURNING id,status",[status,id]);break;
   case "review_status":
    if(!["published","hidden","removed"].includes(status))return fail("Invalid review status.");
    result=await db.query("UPDATE reviews SET status=$1 WHERE id=$2 RETURNING id,status",[status,id]);break;
   case "category_status":
    result=await db.query("UPDATE categories SET is_active=$1 WHERE id=$2 RETURNING id,is_active",[status==="active",id]);break;
   default:return fail("Unknown admin update.");
  }
  if(!result?.rowCount)return fail("Record not found.",404);
  if(action!=="business_approve_paid")await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,$3,$4,$5::jsonb)",[auth.user.id,"admin."+action,action.split("_")[0],id,JSON.stringify({status,...(action==="business_status"?{reason:String(body.reason||"Suspended by Admin").slice(0,1000)}:{})})]);
  return NextResponse.json({record:result.rows[0]});
 }catch(e){console.error("Admin update failed",e);return fail("Could not update this record.",500);}
}
