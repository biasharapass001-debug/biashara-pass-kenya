import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function POST(){
 const user=await currentUser();
 if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 if(!user.must_change_password)return NextResponse.json({ok:true});
 await db.query("UPDATE app_users SET must_change_password=false,updated_at=now() WHERE id=$1",[user.id]);
 return NextResponse.json({ok:true});
}
