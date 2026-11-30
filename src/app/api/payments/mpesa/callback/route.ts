import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {darajaAccessToken,darajaPassword,darajaTimestamp} from "@/lib/daraja";
export const runtime="nodejs";

export async function POST(request:NextRequest){
 let payload:any;
 try{payload=await request.json();}catch{return NextResponse.json({ResultCode:1,ResultDesc:"Invalid JSON"});}
 const callback=payload?.Body?.stkCallback;
 if(!callback?.CheckoutRequestID)return NextResponse.json({ResultCode:1,ResultDesc:"Missing checkout request"});
 const checkoutId=String(callback.CheckoutRequestID);
 const resultCode=Number(callback.ResultCode);
 const items=Array.isArray(callback.CallbackMetadata?.Item)?callback.CallbackMetadata.Item:[];
 const get=(name:string)=>items.find((x:any)=>x.Name===name)?.Value;
 const amount=Number(get("Amount")||0);
 const receipt=String(get("MpesaReceiptNumber")||"");
 const phone=String(get("PhoneNumber")||"");
 const client=await db.connect();
 try{
  await client.query("BEGIN");
  const p=await client.query("SELECT p.id,p.business_id,p.subscription_id,p.amount_kes,p.phone,p.status,b.registration_type,b.registered_by_agent_id,b.verification_status,b.status AS business_status FROM payments p JOIN businesses b ON b.id=p.business_id WHERE p.checkout_request_id=$1 FOR UPDATE OF p",[checkoutId]);
  if(!p.rowCount){await client.query("ROLLBACK");return NextResponse.json({ResultCode:0,ResultDesc:"Callback acknowledged"});}
  const payment=p.rows[0];
  if(payment.status!=="pending"){await client.query("COMMIT");return NextResponse.json({ResultCode:0,ResultDesc:"Already processed"});}
  if(resultCode!==0){
   await client.query("UPDATE payments SET status='failed',result_code=$1,result_description=$2,callback_payload=$3::jsonb WHERE id=$4",[String(resultCode),String(callback.ResultDesc||"Payment failed").slice(0,500),JSON.stringify(payload),payment.id]);
   await client.query("UPDATE subscriptions SET status='cancelled' WHERE id=$1 AND status='pending'",[payment.subscription_id]);
   await client.query("COMMIT");return NextResponse.json({ResultCode:0,ResultDesc:"Failure recorded"});
  }
  const expectedPhone=String(payment.phone||"").replace(/\\D/g,"");
  if(amount!==Number(payment.amount_kes)||!receipt||String(phone)!==expectedPhone){
   await client.query("UPDATE payments SET result_code='VALIDATION_FAILED',result_description='Callback amount, receipt or phone did not match payment request',callback_payload=$1::jsonb WHERE id=$2",[JSON.stringify(payload),payment.id]);
   await client.query("COMMIT");return NextResponse.json({ResultCode:0,ResultDesc:"Callback held for reconciliation"});
  }
  const prior=await client.query("SELECT id FROM payments WHERE provider_reference=$1 AND id<>$2",[receipt,payment.id]);
  if(prior.rowCount){
   await client.query("UPDATE payments SET result_code='DUPLICATE_RECEIPT',result_description='Receipt already used',callback_payload=$1::jsonb WHERE id=$2",[JSON.stringify(payload),payment.id]);
   await client.query("COMMIT");return NextResponse.json({ResultCode:0,ResultDesc:"Duplicate receipt held"});
  }
  const {token,config}=await darajaAccessToken();
  const timestamp=darajaTimestamp();
  const queryResponse=await fetch(config.base+"/mpesa/stkpushquery/v1/query",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({BusinessShortCode:config.shortcode,Password:darajaPassword(config.shortcode,config.passkey,timestamp),Timestamp:timestamp,CheckoutRequestID:checkoutId}),cache:"no-store"});
  const queryData=await queryResponse.json();
  if(!queryResponse.ok||String(queryData.ResultCode??"")!=="0"){
   await client.query("UPDATE payments SET result_code='QUERY_PENDING',result_description=$1,callback_payload=$2::jsonb WHERE id=$3",[String(queryData.ResultDesc||queryData.errorMessage||"Safaricom transaction verification is pending").slice(0,500),JSON.stringify(payload),payment.id]);
   await client.query("COMMIT");
   return NextResponse.json({ResultCode:0,ResultDesc:"Payment held for verification"});
  }
  await client.query("UPDATE payments SET status='success',provider_reference=$1,result_code='0',result_description=$2,callback_payload=$3::jsonb WHERE id=$4",[receipt,String(callback.ResultDesc||"Success").slice(0,500),JSON.stringify(payload),payment.id]);
  await client.query("UPDATE subscriptions SET status='active',starts_at=GREATEST(now(),COALESCE((SELECT MAX(expires_at) FROM subscriptions WHERE business_id=$1 AND status='active' AND expires_at>now()),now())),expires_at=GREATEST(now(),COALESCE((SELECT MAX(expires_at) FROM subscriptions WHERE business_id=$1 AND status='active' AND expires_at>now()),now())) + interval '30 days' WHERE id=$2 AND status='pending'",[payment.business_id,payment.subscription_id]);
  await client.query("UPDATE subscriptions SET status='expired' WHERE business_id=$1 AND status='active' AND id<>$2",[payment.business_id,payment.subscription_id]);
  if(payment.business_status!=="suspended"&&payment.verification_status==="verified"){
   await client.query("UPDATE businesses SET status='active',updated_at=now() WHERE id=$1",[payment.business_id]);
  }
  if(payment.registration_type==="agent"&&payment.registered_by_agent_id){
   await client.query("INSERT INTO agent_commissions(agent_id,business_id,subscription_id,amount_kes,status) VALUES($1,$2,$3,1000,'pending') ON CONFLICT (business_id) WHERE status <> 'rejected' DO NOTHING",[payment.registered_by_agent_id,payment.business_id,payment.subscription_id]);
  }
  await client.query("COMMIT");
  return NextResponse.json({ResultCode:0,ResultDesc:"Payment confirmed"});
 }catch(e){
  await client.query("ROLLBACK");console.error("Daraja callback processing failed",e);
  return NextResponse.json({ResultCode:1,ResultDesc:"Callback processing failed"},{status:500});
 }finally{client.release();}
}
