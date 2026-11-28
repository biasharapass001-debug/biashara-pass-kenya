import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function PATCH(request:NextRequest,context:{params:Promise<{offerId:string}>}){
 const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const {offerId}=await context.params,body=await request.json(),status=String(body.status||"");
 if(!["accepted","declined","countered","withdrawn"].includes(status))return NextResponse.json({error:"Invalid offer action."},{status:400});
 const r=await db.query(`SELECT o.*,c.customer_user_id,b.owner_user_id FROM offers o JOIN conversations c ON c.id=o.conversation_id JOIN businesses b ON b.id=c.business_id
 WHERE o.id=$1 AND (c.customer_user_id=$2 OR b.owner_user_id=$2)`,[offerId,user.id]);
 if(!r.rowCount)return NextResponse.json({error:"Offer not found."},{status:404});
 const offer=r.rows[0],isProposer=offer.proposed_by===user.id;
 if(isProposer&&status!=="withdrawn")return NextResponse.json({error:"Only the other participant can accept, decline or counter an offer."},{status:403});
 if(!isProposer&&status==="withdrawn")return NextResponse.json({error:"Only the proposer can withdraw an offer."},{status:403});
 if(offer.status!=="pending")return NextResponse.json({error:"This offer is no longer pending."},{status:409});
 const updated=await db.query("UPDATE offers SET status=$1,updated_at=now() WHERE id=$2 RETURNING *",[status,offerId]);
 const recipient=isProposer?(offer.customer_user_id===user.id?offer.owner_user_id:offer.customer_user_id):offer.proposed_by;
 await db.query("INSERT INTO messages(conversation_id,sender_user_id,body,message_type) VALUES($1,$2,$3,'system')",[offer.conversation_id,user.id,"Offer "+status]);
 await db.query("UPDATE conversations SET last_message_at=now() WHERE id=$1",[offer.conversation_id]);
 await db.query("INSERT INTO notifications(user_id,type,title,body,reference_type,reference_id) VALUES($1,'offer_update','Offer updated',$2,'conversation',$3)",[recipient,"Your offer was "+status,offer.conversation_id]);
 return NextResponse.json({offer:updated.rows[0]});
}
