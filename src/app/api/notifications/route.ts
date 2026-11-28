import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function GET(){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 const r=await db.query("SELECT id,type,title,body,reference_type,reference_id,read_at,created_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50",[user.id]);return NextResponse.json({notifications:r.rows,unread:r.rows.filter(n=>!n.read_at).length});}
export async function PATCH(request:NextRequest){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});const body=await request.json();
 if(body.all===true){await db.query("UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL",[user.id]);return NextResponse.json({updated:true});}
 const id=String(body.notification_id||"");if(!id)return NextResponse.json({error:"Notification id required."},{status:400});
 const r=await db.query("UPDATE notifications SET read_at=now() WHERE id=$1 AND user_id=$2 RETURNING id",[id,user.id]);if(!r.rowCount)return NextResponse.json({error:"Notification not found."},{status:404});return NextResponse.json({updated:true});}
