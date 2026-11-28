import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

async function participant(conversationId:string,userId:string) {
  const r=await db.query(`SELECT c.id,b.owner_user_id,c.customer_user_id FROM conversations c JOIN businesses b ON b.id=c.business_id WHERE c.id=$1 AND (c.customer_user_id=$2 OR b.owner_user_id=$2)`,[conversationId,userId]);
  return r.rows[0] ?? null;
}
export async function GET(_:NextRequest,context:{params:Promise<{conversationId:string}>}) {
  const user=await currentUser(); if(!user) return NextResponse.json({error:"Sign in required"},{status:401});
  const {conversationId}=await context.params;
  if(!await participant(conversationId,user.id)) return NextResponse.json({error:"Not found"},{status:404});
  const result=await db.query("SELECT id,sender_user_id,body,message_type,attachments,created_at,read_at,(sender_user_id=$2) AS is_mine FROM messages WHERE conversation_id=$1 ORDER BY created_at ASC LIMIT 300",[conversationId,user.id]);
  await db.query("UPDATE messages SET read_at=now() WHERE conversation_id=$1 AND sender_user_id<>$2 AND read_at IS NULL",[conversationId,user.id]);
  return NextResponse.json({messages:result.rows});
}
export async function POST(request:NextRequest,context:{params:Promise<{conversationId:string}>}) {
  const user=await currentUser(); if(!user) return NextResponse.json({error:"Sign in required"},{status:401});
  const {conversationId}=await context.params;
  const body=await request.json(); const message=String(body.body||"").trim();
  if(!message || message.length>4000) return NextResponse.json({error:"Message must be between 1 and 4,000 characters."},{status:400});
  const conv=await participant(conversationId,user.id); if(!conv) return NextResponse.json({error:"Conversation not found."},{status:404});
  const blocked=await db.query("SELECT 1 FROM conversation_blocks WHERE conversation_id=$1 LIMIT 1",[conversationId]);
  if(blocked.rowCount) return NextResponse.json({error:"This conversation is blocked."},{status:403});
  const created=await db.query("INSERT INTO messages(conversation_id,sender_user_id,body,message_type) VALUES($1,$2,$3,'text') RETURNING *",[conversationId,user.id,message]);
  await db.query("UPDATE conversations SET last_message_at=now() WHERE id=$1",[conversationId]);
  const recipient=conv.customer_user_id===user.id?conv.owner_user_id:conv.customer_user_id;
  await db.query("INSERT INTO notifications(user_id,type,title,body,reference_type,reference_id) VALUES($1,'chat_message','New message',$2,'conversation',$3)",[recipient,message.slice(0,180),conversationId]);
  return NextResponse.json({message:created.rows[0]},{status:201});
}
