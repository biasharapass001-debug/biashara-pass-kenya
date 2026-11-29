import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {db} from "@/lib/db";

const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
const hash=(token:string)=>createHash("sha256").update(token).digest("hex");
const signatureOk=(value:string)=>value.startsWith("data:image/png;base64,")&&/^[A-Za-z0-9+/=]+$/.test(value.slice(22))&&value.length<=700000;

export async function GET(_request:NextRequest,{params}:{params:Promise<{token:string}>}){
 try{
  const {token}=await params;
  if(!/^[a-f0-9]{64}$/i.test(token))return fail("This signing link is invalid.",404);
  const q=await db.query(`SELECT id,contract_reference,title,contract_type,body,status,recipient_name,recipient_email,recipient_phone,invite_expires_at,agent_signed_at,agent_signature_key,director_signed_at,director_signature_key,company_stamp_key,stamp_applied_at
   FROM contracts WHERE invite_token_hash=$1 LIMIT 1`,[hash(token)]);
  if(!q.rowCount)return fail("This signing link is invalid or has been replaced.",404);
  const c=q.rows[0];
  if(c.status==="void"||c.status==="rejected")return fail("This contract is no longer available for signing.",410);
  if(c.status==="sent"&&(!c.invite_expires_at||new Date(c.invite_expires_at).getTime()<Date.now()))return fail("This signing link has expired. Please contact Biashara Pass Kenya for a new link.",410);
  return NextResponse.json({contract:c});
 }catch(e){console.error("Public contract lookup failed",e);return fail("Could not load this contract. Please try again.",500);}
}

export async function POST(request:NextRequest,{params}:{params:Promise<{token:string}>}){
 try{
  const {token}=await params;
  if(!/^[a-f0-9]{64}$/i.test(token))return fail("This signing link is invalid.",404);
  const body=await request.json();
  const fullName=String(body.full_name||"").trim().slice(0,160);
  const phone=String(body.phone||"").trim().slice(0,40);
  const signature=String(body.signature_data||"");
  if(fullName.length<2)return fail("Enter your full legal name.");
  if(!signatureOk(signature))return fail("Please provide a valid signature image (maximum 500 KB).");
  if(body.accept_terms!==true)return fail("You must confirm that you have read and accepted the agreement.");
  const result=await db.query(`UPDATE contracts SET status='awaiting_admin',recipient_name=$1::text,
    recipient_phone=COALESCE(NULLIF($2::text,''),recipient_phone),
    recipient_details=COALESCE(recipient_details,'{}'::jsonb)||jsonb_build_object('signed_full_name',$1::text,'signed_phone',$2::text),
    agent_signature_key=$3,agent_signed_at=now(),updated_at=now()
    WHERE invite_token_hash=$4 AND status='sent' AND invite_expires_at>now() AND agent_signed_at IS NULL
    RETURNING id,contract_reference,status,agent_signed_at`,[fullName,phone,signature,hash(token)]);
  if(!result.rowCount)return fail("This contract has already been signed, expired, or the link has been replaced.",409);
  return NextResponse.json({success:true,contract:result.rows[0]});
 }catch(e){console.error("Public contract signing failed",e);return fail("Could not submit your signature. Please try again.",500);}
}
