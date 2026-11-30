import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";

async function access(conversationId:string,request:NextRequest){
 const user=await currentUser();
 if(user){
  const r=await db.query(`SELECT c.id,b.owner_user_id,c.customer_user_id FROM conversations c JOIN businesses b ON b.id=c.business_id
   WHERE c.id=$1 AND (c.customer_user_id=$2 OR b.owner_user_id=$2)`,[conversationId,user.id]);
  if(r.rowCount)return {conversation:r.rows[0],userId:user.id,guest:false};
 }
 const token=request.headers.get("x-guest-chat-token")||"";
 if(!token)return null;
 const hash=createHash("sha256").update(token).digest("hex");
 const r=await db.query(`SELECT c.id,b.owner_user_id,c.customer_user_id FROM conversations c JOIN businesses b ON b.id=c.business_id
  JOIN guest_conversation_access g ON g.conversation_id=c.id
  WHERE c.id=$1 AND g.token_hash=$2 AND g.expires_at>now()`,[conversationId,hash]);
 if(!r.rowCount)return null;
 await db.query("UPDATE guest_conversation_access SET last_seen_at=now() WHERE conversation_id=$1",[conversationId]);
 return {conversation:r.rows[0],userId:r.rows[0].customer_user_id,guest:true};
}
export async function GET(request:NextRequest,context:{params:Promise<{conversationId:string}>}){
 const {conversationId}=await context.params,auth=await access(conversationId,request);
 if(!auth)return NextResponse.json({error:"This chat link is invalid or expired."},{status:401});
 const result=await db.query("SELECT id,sender_user_id,body,message_type,attachments,created_at,read_at,(sender_user_id=$2) AS is_mine FROM messages WHERE conversation_id=$1 ORDER BY created_at ASC LIMIT 300",[conversationId,auth.userId]);
 await db.query("UPDATE messages SET read_at=now() WHERE conversation_id=$1 AND sender_user_id<>$2 AND read_at IS NULL",[conversationId,auth.userId]);
 const meta=await db.query("SELECT b.name AS business_name,p.title AS product_title FROM conversations c JOIN businesses b ON b.id=c.business_id LEFT JOIN products p ON p.id=c.product_id WHERE c.id=$1",[conversationId]);\n return NextResponse.json({messages:result.rows,conversation:meta.rows[0]||null});
}
export async function POST(request:NextRequest,context:{params:Promise<{conversationId:string}>}){
 const {conversationId}=await context.params,auth=await access(conversationId,request);
 if(!auth)return NextResponse.json({error:"This chat link is invalid or expired."},{status:401});
 const body=await request.json(),message=String(body.body||"").trim();
 if(!message||message.length>4000)return NextResponse.json({error:"Message must be between 1 and 4,000 characters."},{status:400});
 const blocked=await db.query("SELECT 1 FROM conversation_blocks WHERE conversation_id=$1 LIMIT 1",[conversationId]);
 if(blocked.rowCount)return NextResponse.json({error:"This conversation is blocked."},{status:403});
 const created=await db.query("INSERT INTO messages(conversation_id,sender_user_id,body,message_type) VALUES($1,$2,$3,'text') RETURNING *",[conversationId,auth.userId,message]);
 await db.query("UPDATE conversations SET last_message_at=now() WHERE id=$1",[conversationId]);
 const recipient=auth.conversation.customer_user_id===auth.userId?auth.conversation.owner_user_id:auth.conversation.customer_user_id;
 await db.query("INSERT INTO notifications(user_id,type,title,body,reference_type,reference_id) VALUES($1,'chat_message',$2,$3,'conversation',$4)",[recipient,auth.guest?"New message from buyer":"New message",message.slice(0,180),conversationId]);
 return NextResponse.json({message:created.rows[0]},{status:201});
}
