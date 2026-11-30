import {NextRequest,NextResponse} from "next/server";
import {createHash,randomBytes} from "node:crypto";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";

export async function GET(){
 const user=await currentUser();
 if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const result=await db.query(`SELECT c.id,c.created_at,c.last_message_at,b.id AS business_id,b.name AS business_name,p.title AS product_title,
   COALESCE(g.buyer_name,cu.full_name) AS buyer_name,g.buyer_phone,
   (SELECT body FROM messages m WHERE m.conversation_id=c.id ORDER BY created_at DESC LIMIT 1) AS last_message,
   (SELECT count(*)::int FROM messages m WHERE m.conversation_id=c.id AND m.sender_user_id<>$1 AND m.read_at IS NULL) AS unread_count
  FROM conversations c JOIN businesses b ON b.id=c.business_id LEFT JOIN products p ON p.id=c.product_id
  JOIN app_users cu ON cu.id=c.customer_user_id LEFT JOIN guest_conversation_access g ON g.conversation_id=c.id
  WHERE c.customer_user_id=$1 OR b.owner_user_id=$1 ORDER BY c.last_message_at DESC NULLS LAST,c.created_at DESC`,[user.id]);
 return NextResponse.json({conversations:result.rows});
}

export async function POST(request:NextRequest){
 let body:Record<string,unknown>;
 try{body=await request.json();}catch{return NextResponse.json({error:"Please enter valid chat details."},{status:400});}
 const businessId=String(body.business_id||"").trim(),productId=body.product_id?String(body.product_id):null;
 const business=await db.query("SELECT id,owner_user_id FROM businesses WHERE id=$1 AND status='active'",[businessId]);
 if(!business.rowCount)return NextResponse.json({error:"This shop is not currently available for chat."},{status:404});
 if(productId){const product=await db.query("SELECT id FROM products WHERE id=$1 AND business_id=$2 AND status='active'",[productId,businessId]);if(!product.rowCount)return NextResponse.json({error:"This product is no longer available."},{status:404});}
 const user=body.guest_chat===true?null:await currentUser();
 if(user){
  const created=await db.query(`INSERT INTO conversations(customer_user_id,business_id,product_id) VALUES($1,$2,$3)
   ON CONFLICT DO NOTHING RETURNING id`,[user.id,businessId,productId]);
  let id=created.rows[0]?.id;
  if(!id){const existing=await db.query("SELECT id FROM conversations WHERE customer_user_id=$1 AND business_id=$2 AND product_id IS NOT DISTINCT FROM $3 LIMIT 1",[user.id,businessId,productId]);id=existing.rows[0]?.id;}
  if(!id)return NextResponse.json({error:"Could not start the conversation."},{status:500});
  return NextResponse.json({conversation_id:id,guest:false},{status:201});
 }
 const buyerName=String(body.buyer_name||"").trim().slice(0,100),buyerPhone=String(body.buyer_phone||"").replace(/[\\s()-]/g,"").slice(0,20);
 if(buyerName.length<2||buyerPhone.length<9||buyerPhone.length>16||!/^\\+?\\d+$/.test(buyerPhone))
  return NextResponse.json({error:"Enter your name and a valid phone number so the seller can identify and contact you."},{status:400});
 const recent=await db.query("SELECT count(*)::int AS n FROM guest_conversation_access WHERE buyer_phone=$1 AND created_at>now()-interval '1 day'",[buyerPhone]);
 if(Number(recent.rows[0]?.n||0)>=10)return NextResponse.json({error:"You have started several chats today. Please try again later."},{status:429});
 const token=randomBytes(32).toString("base64url"),tokenHash=createHash("sha256").update(token).digest("hex");
 const client=await db.connect();
 try{
  await client.query("BEGIN");
  const guest=await client.query("INSERT INTO app_users(full_name,status) VALUES($1,'active') RETURNING id",[buyerName]);
  const conversation=await client.query("INSERT INTO conversations(customer_user_id,business_id,product_id) VALUES($1,$2,$3) RETURNING id",[guest.rows[0].id,businessId,productId]);
  await client.query("INSERT INTO guest_conversation_access(conversation_id,token_hash,buyer_name,buyer_phone) VALUES($1,$2,$3,$4)",[conversation.rows[0].id,tokenHash,buyerName,buyerPhone]);
  await client.query("INSERT INTO notifications(user_id,type,title,body,reference_type,reference_id) VALUES($1,'chat_message','New buyer enquiry',$2,'conversation',$3)",[business.rows[0].owner_user_id,buyerName+" started a chat. Phone: "+buyerPhone,conversation.rows[0].id]);
  await client.query("COMMIT");
  return NextResponse.json({conversation_id:conversation.rows[0].id,access_token:token,guest:true},{status:201});
 }catch(error){await client.query("ROLLBACK");console.error("Guest chat creation failed",error);return NextResponse.json({error:"Could not start chat. Please try again."},{status:500});}
 finally{client.release();}
}
