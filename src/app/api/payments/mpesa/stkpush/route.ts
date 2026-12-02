import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
import {darajaAccessToken,darajaPassword,darajaTimestamp,makeAccountReference,normalizeMpesaPhone,parseDarajaResponse} from "@/lib/daraja";

export const runtime="nodejs";
const fail=(error:string,status=400)=>NextResponse.json({error},{status});

export async function POST(request:NextRequest){
 const user=await currentUser();
 if(!user)return fail("Sign in to your business account first.",401);
 try{
  const body=await request.json();
  const requestedAmount=Number(body.amount_kes);
  if(!Number.isSafeInteger(requestedAmount)||requestedAmount<1||requestedAmount>1000000)return fail("Enter a valid payment amount between KES 1 and KES 1,000,000.");
  const businessId=String(body.business_id||"");
  const phone=normalizeMpesaPhone(String(body.phone||""));
  if(!businessId)return fail("Choose the business to pay for.");
  const {token,config}=await darajaAccessToken();
  const client=await db.connect();
  let paymentId="",subscriptionId="",amount=0,accountReference="",businessName="";
  try{
   await client.query("BEGIN");
   const b=await client.query("SELECT id,name,status,verification_status,registration_type,registered_by_agent_id FROM businesses WHERE id=$1 AND owner_user_id=$2 FOR UPDATE",[businessId,user.id]);
   if(!b.rowCount){await client.query("ROLLBACK");return fail("Business not found in your account.",404);}
   if(b.rows[0].status==="suspended"){await client.query("ROLLBACK");return fail("This business is suspended. Contact Admin before making payment.",409);}
   if(b.rows[0].verification_status!=="verified"){await client.query("ROLLBACK");return fail("Your business must be verified by Admin before payment.",409);}
   const activeTrial=await client.query("SELECT id,expires_at FROM subscriptions WHERE business_id=$1 AND status='active' AND is_trial=true AND expires_at>now() ORDER BY created_at DESC LIMIT 1",[businessId]);
   if(activeTrial.rowCount){await client.query("ROLLBACK");return fail("Your free registration trial is active until 10 December 2026 at 11:59 PM Kenya time. No payment is due during the offer.",409);}
   const pending=await client.query("SELECT id FROM payments WHERE business_id=$1 AND status='pending' AND created_at>now()-interval '10 minutes' ORDER BY created_at DESC LIMIT 1",[businessId]);
   if(pending.rowCount){await client.query("ROLLBACK");return fail("A payment prompt is already pending. Check your phone or wait 10 minutes before trying again.",409);}
   const paid=await client.query("SELECT EXISTS(SELECT 1 FROM payments WHERE business_id=$1 AND status='success') AS has_paid",[businessId]);
   amount=requestedAmount;
   const plan=await client.query("SELECT id,duration_days FROM plans WHERE is_active=true ORDER BY CASE WHEN name='Business Pass' THEN 0 ELSE 1 END,created_at LIMIT 1");
   if(!plan.rowCount){await client.query("ROLLBACK");return fail("No active subscription plan is configured. Contact Admin.",409);}
   const sub=await client.query("INSERT INTO subscriptions(business_id,plan_id,status) VALUES($1,$2,'pending') RETURNING id",[businessId,plan.rows[0].id]);
   subscriptionId=sub.rows[0].id;
   accountReference=makeAccountReference(businessId);
   const p=await client.query("INSERT INTO payments(business_id,subscription_id,provider,amount_kes,phone,status,account_reference) VALUES($1,$2,'mpesa',$3,$4,'pending',$5) RETURNING id",[businessId,subscriptionId,amount,phone,accountReference]);
   paymentId=p.rows[0].id;businessName=b.rows[0].name;
   await client.query("COMMIT");
  }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}

  const timestamp=darajaTimestamp();
  const payload={
   BusinessShortCode:config.shortcode,
   Password:darajaPassword(config.shortcode,config.passkey,timestamp),
   Timestamp:timestamp,
   TransactionType:"CustomerBuyGoodsOnline",
   Amount:amount,
   PartyA:phone,
   PartyB:config.tillNumber,
   PhoneNumber:phone,
   CallBackURL:config.callbackUrl,
   AccountReference:accountReference,
   TransactionDesc:"Biashara Pass "+businessName+" subscription"
  };
  let response:Response;
  try{
   response=await fetch(config.base+"/mpesa/stkpush/v1/processrequest",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store"});
  }catch(e){
   const detail=e instanceof Error?e.message:"Network request failed";
   await db.query("UPDATE payments SET status='failed',result_description=$1 WHERE id=$2",[("Could not reach Safaricom: "+detail).slice(0,500),paymentId]);
   await db.query("UPDATE subscriptions SET status='cancelled' WHERE id=$1 AND status='pending'",[subscriptionId]);
   console.error("Daraja STK network failure",detail);
   return fail("Could not connect to Safaricom Daraja. Please try again. "+detail,502);
  }
  let data:Record<string,unknown>;
  try{
   data=await parseDarajaResponse(response,"Safaricom STK push");
  }catch(e){
   const detail=e instanceof Error?e.message:"Safaricom returned an unreadable response.";
   await db.query("UPDATE payments SET status='failed',result_description=$1 WHERE id=$2",[detail.slice(0,500),paymentId]);
   await db.query("UPDATE subscriptions SET status='cancelled' WHERE id=$1 AND status='pending'",[subscriptionId]);
   console.error("Daraja STK response error",{httpStatus:response.status,message:detail});
   return fail(detail,502);
  }
  if(String(data.ResponseCode??"")!=="0"){
   const detail=String(data.errorMessage||data.ResponseDescription||data.ResponseCode||"Safaricom rejected the STK request.").slice(0,400);
   await db.query("UPDATE payments SET status='failed',result_description=$1 WHERE id=$2",[detail,paymentId]);
   await db.query("UPDATE subscriptions SET status='cancelled' WHERE id=$1 AND status='pending'",[subscriptionId]);
   console.error("Daraja STK rejected",{responseCode:String(data.ResponseCode??""),message:detail});
   return fail("Safaricom rejected the STK request: "+detail,502);
  }
  await db.query("UPDATE payments SET checkout_request_id=$1,merchant_request_id=$2,provider_reference=$1 WHERE id=$3",[String(data.CheckoutRequestID),String(data.MerchantRequestID||""),paymentId]);
  return NextResponse.json({success:true,message:"M-Pesa prompt sent. Enter your M-Pesa PIN on your phone to complete payment.",amount_kes:amount,checkout_request_id:data.CheckoutRequestID});
 }catch(e){
  const detail=e instanceof Error?e.message:"Unknown payment error";
  console.error("Daraja STK push failed",detail);
  const safe= /^(Enter a valid|Daraja |Safaricom )/.test(detail);
  return fail(safe?detail:"M-Pesa payment could not be started. "+detail,500);
 }
}
