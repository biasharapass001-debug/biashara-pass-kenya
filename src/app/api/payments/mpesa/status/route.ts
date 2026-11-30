import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";

export const runtime="nodejs";

export async function GET(request:NextRequest){
 const user=await currentUser();
 if(!user)return NextResponse.json({error:"Sign in to your business account first."},{status:401});
 const checkoutId=String(request.nextUrl.searchParams.get("checkout_request_id")||"").trim();
 if(!checkoutId)return NextResponse.json({error:"A checkout request ID is required."},{status:400});
 try{
  const result=await db.query(
   "SELECT p.status,p.result_code,p.result_description,p.amount_kes FROM payments p JOIN businesses b ON b.id=p.business_id WHERE p.checkout_request_id=$1 AND b.owner_user_id=$2 LIMIT 1",
   [checkoutId,user.id]
  );
  if(!result.rowCount)return NextResponse.json({error:"Payment not found for this business."},{status:404});
  const payment=result.rows[0];
  return NextResponse.json({
   status:String(payment.status||"pending"),
   result_code:payment.result_code===null?null:String(payment.result_code),
   result_description:payment.result_description?String(payment.result_description):null,
   amount_kes:Number(payment.amount_kes||0)
  });
 }catch(error){
  console.error("M-Pesa status check failed",error);
  return NextResponse.json({error:"Could not check payment status. Please refresh and try again."},{status:500});
 }
}
