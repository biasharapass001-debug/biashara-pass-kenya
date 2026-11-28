import {NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function GET(){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
const r=await db.query(`SELECT b.*, (SELECT count(*)::int FROM products p WHERE p.business_id=b.id AND p.status<>'removed') AS product_count
FROM businesses b WHERE b.owner_user_id=$1 ORDER BY b.created_at DESC`,[user.id]);return NextResponse.json({businesses:r.rows});}
