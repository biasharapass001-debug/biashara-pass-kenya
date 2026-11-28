import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function POST(_:Request,context:{params:Promise<{conversationId:string}>}){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const {conversationId}=await context.params;const c=await db.query(`SELECT c.id FROM conversations c JOIN businesses b ON b.id=c.business_id WHERE c.id=$1 AND (c.customer_user_id=$2 OR b.owner_user_id=$2)`,[conversationId,user.id]);
 if(!c.rowCount)return NextResponse.json({error:"Conversation not found."},{status:404});
 await db.query("INSERT INTO conversation_blocks(conversation_id,blocked_by_user_id) VALUES($1,$2) ON CONFLICT DO NOTHING",[conversationId,user.id]);
 return NextResponse.json({blocked:true});
}
