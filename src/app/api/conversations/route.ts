import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({error:"Sign in required"},{status:401});
  const result = await db.query(
    `SELECT c.id,c.created_at,c.last_message_at,b.id AS business_id,b.name AS business_name,p.title AS product_title,
       (SELECT body FROM messages m WHERE m.conversation_id=c.id ORDER BY created_at DESC LIMIT 1) AS last_message,
       (SELECT count(*)::int FROM messages m WHERE m.conversation_id=c.id AND m.sender_user_id<>$1 AND m.read_at IS NULL) AS unread_count
     FROM conversations c JOIN businesses b ON b.id=c.business_id LEFT JOIN products p ON p.id=c.product_id
     WHERE c.customer_user_id=$1 OR b.owner_user_id=$1 ORDER BY c.last_message_at DESC NULLS LAST,c.created_at DESC`,[user.id]);
  return NextResponse.json({conversations:result.rows});
}

export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({error:"Sign in required"},{status:401});
  const body = await request.json();
  const businessId = String(body.business_id||"");
  const productId = body.product_id ? String(body.product_id) : null;
  const business = await db.query("SELECT id FROM businesses WHERE id=$1 AND status='active'",[businessId]);
  if (!business.rowCount) return NextResponse.json({error:"Shop not found."},{status:404});
  const created = await db.query(
    `INSERT INTO conversations(customer_user_id,business_id,product_id)
     VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id`,[user.id,businessId,productId]
  );
  let conversationId = created.rows[0]?.id;
  if (!conversationId) {
    const existing = await db.query("SELECT id FROM conversations WHERE customer_user_id=$1 AND business_id=$2 AND product_id IS NOT DISTINCT FROM $3 LIMIT 1",[user.id,businessId,productId]);
    conversationId = existing.rows[0]?.id;
  }
  if (!conversationId) return NextResponse.json({error:"Could not start conversation."},{status:500});
  return NextResponse.json({conversation_id:conversationId},{status:201});
}
