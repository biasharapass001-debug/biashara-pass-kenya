import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(_: NextRequest, context: { params: Promise<{ productId: string }> }) {
  const { productId } = await context.params;
  const product = await db.query(
    `SELECT p.id,p.title,p.description,p.price_kes,p.old_price_kes,p.stock_quantity,p.availability_status,
            b.id AS business_id,b.name AS business_name,b.town,b.county,b.phone,b.verification_status,\n            ST_Y(b.location::geometry) AS latitude, ST_X(b.location::geometry) AS longitude,
            c.name AS category,
            COALESCE((SELECT json_agg(pi.image_url ORDER BY pi.sort_order) FROM product_images pi WHERE pi.product_id=p.id),'[]'::json) AS images
     FROM products p JOIN businesses b ON b.id=p.business_id
     LEFT JOIN categories c ON c.id=p.category_id
     WHERE p.id=$1 AND p.status='active' AND b.status='active' LIMIT 1`,
    [productId]
  );
  if (!product.rowCount) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  const reviews = await db.query(
    `SELECT r.id,r.rating,r.comment,r.created_at,u.full_name AS customer_name
     FROM product_reviews r JOIN app_users u ON u.id=r.customer_user_id
     WHERE r.product_id=$1 AND r.status='published'
     ORDER BY r.created_at DESC LIMIT 100`,
    [productId]
  );
  const summary = await db.query(
    `SELECT COUNT(*)::int AS review_count, COALESCE(ROUND(AVG(rating)::numeric,1),0) AS average_rating
     FROM product_reviews WHERE product_id=$1 AND status='published'`,
    [productId]
  );
  return NextResponse.json({ product: product.rows[0], reviews: reviews.rows, summary: summary.rows[0] });
}

export async function POST(request: NextRequest, context: { params: Promise<{ productId: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in to leave a review." }, { status: 401 });
  const { productId } = await context.params;
  const body = await request.json();
  const rating = Number(body.rating);
  const comment = String(body.comment || "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return NextResponse.json({ error: "Choose a rating from 1 to 5 stars." }, { status: 400 });
  if (comment.length < 2 || comment.length > 1200) return NextResponse.json({ error: "Write a comment between 2 and 1,200 characters." }, { status: 400 });
  const product = await db.query(
    `SELECT p.id,b.id AS business_id,b.owner_user_id
     FROM products p JOIN businesses b ON b.id=p.business_id
     WHERE p.id=$1 AND p.status='active' AND b.status='active' LIMIT 1`,
    [productId]
  );
  if (!product.rowCount) return NextResponse.json({ error: "Product not found." }, { status: 404 });
  if (product.rows[0].owner_user_id === user.id) return NextResponse.json({ error: "You cannot review your own product." }, { status: 403 });
  const saved = await db.query(
    `INSERT INTO product_reviews(product_id,customer_user_id,rating,comment,status)
     VALUES($1,$2,$3,$4,'published')
     ON CONFLICT(product_id,customer_user_id)
     DO UPDATE SET rating=EXCLUDED.rating,comment=EXCLUDED.comment,status='published',updated_at=now()
     RETURNING id,rating,comment,created_at`,
    [productId,user.id,rating,comment]
  );
  return NextResponse.json({ review: saved.rows[0], message: "Your review has been posted." }, { status: 201 });
}
