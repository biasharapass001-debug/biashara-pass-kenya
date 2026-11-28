import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function POST(request:NextRequest,context:{params:Promise<{conversationId:string}>}){
 const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const {conversationId}=await context.params,body=await request.json(),amount=Number(body.amount_kes),note=String(body.note||"").trim();
 if(!Number.isFinite(amount)||amount<=0)return NextResponse.json({error:"Enter a valid offer amount in KES."},{status:400});
 const c=await db.query(`SELECT c.id,c.customer_user_id,b.owner_user_id FROM conversations c JOIN businesses b ON b.id=c.business_id WHERE c.id=$1 AND (c.customer_user_id=$2 OR b.owner_user_id=$2)`,[conversationId,user.id]);
 if(!c.rowCount)return NextResponse.json({error:"Conversation not found."},{status:404});
 const blocked=await db.query("SELECT 1 FROM conversation_blocks WHERE conversation_id=$1",[conversationId]);if(blocked.rowCount)return NextResponse.json({error:"Conversation is blocked."},{status:403});
 const offer=await db.query("INSERT INTO offers(conversation_id,proposed_by,amount_kes,note) VALUES($1,$2,$3,$4) RETURNING *",[conversationId,user.id,amount,note]);
 const recipient=c.rows[0].customer_user_id===user.id?c.rows[0].owner_user_id:c.rows[0].customer_user_id;
 await db.query("INSERT INTO messages(conversation_id,sender_user_id,body,message_type) VALUES($1,$2,$3,'offer')",[conversationId,user.id,"Offer: KES "+amount.toLocaleString("en-KE")+(note?" — "+note:"")]);
 await db.query("UPDATE conversations SET last_message_at=now() WHERE id=$1",[conversationId]);
 await db.query("INSERT INTO notifications(user_id,type,title,body,reference_type,reference_id) VALUES($1,'offer','New price offer',$2,'conversation',$3)",[recipient,"KES "+amount.toLocaleString("en-KE"),conversationId]);
 return NextResponse.json({offer:offer.rows[0]},{status:201});
}
