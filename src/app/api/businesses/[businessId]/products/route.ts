import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

const imageIsValid = (value: unknown) =>
  typeof value === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(value) && value.length <= 700000;

async function eligibleBusiness(businessId: string, userId: string, client: any) {
  const result = await client.query(
    `SELECT b.id,b.status,b.verification_status,
      EXISTS(SELECT 1 FROM subscriptions s WHERE s.business_id=b.id AND s.status='active' AND s.expires_at>now()) AS subscription_active
     FROM businesses b WHERE b.id=$1 AND b.owner_user_id=$2 FOR UPDATE`,
    [businessId, userId]
  );
  if (!result.rowCount) return { error: "Business not found or access denied.", status: 404 };
  const business = result.rows[0];
  if (business.status === "suspended") return { error: "Your shop is suspended. Product changes are disabled. Contact Biashara Pass Admin.", status: 403 };
  if (business.status !== "active" || business.verification_status !== "verified" || !business.subscription_active)
    return { error: "Your shop must be Admin-approved, verified and have an active subscription before changing product listings.", status: 403 };
  return { business };
}

function validateProduct(body: any) {
  const title = String(body.title || "").trim();
  const price = Number(body.price_kes);
  const oldPrice = body.old_price_kes === null || body.old_price_kes === undefined || body.old_price_kes === "" ? null : Number(body.old_price_kes);
  const stock = Number(body.stock_quantity ?? 0);
  const availabilityStatus = String(body.availability_status || (stock > 0 ? "in_stock" : "out_of_stock"));
  const images = Array.isArray(body.images) ? body.images : [];
  if (title.length < 2 || !Number.isFinite(price) || price <= 0)
    return { error: "A product title and positive KES selling price are required." };
  if (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice <= price))
    return { error: "The original price must be higher than the new selling price to show a discount." };
  if (!["in_stock","out_of_stock","coming_soon"].includes(availabilityStatus))
    return { error: "Choose In stock, Out of stock or Coming soon." };
  if (availabilityStatus === "in_stock" && (!Number.isInteger(stock) || stock < 1))
    return { error: "Enter at least one available unit for an in-stock product." };
  if (!Number.isInteger(stock) || stock < 0)
    return { error: "Stock quantity must be zero or a positive whole number." };
  if (images.length > 5 || images.some((image: unknown) => !imageIsValid(image)))
    return { error: "Add up to 5 valid product photos. Each photo must be under 700 KB after compression." };
  return { title, price, oldPrice, stock, availabilityStatus, images };
}

async function categoryId(slug: unknown) {
  if (!slug) return null;
  const result = await db.query("SELECT id FROM categories WHERE slug=$1 AND is_active=true", [String(slug)]);
  return result.rows[0]?.id ?? null;
}

export async function POST(request: NextRequest, context: { params: Promise<{ businessId: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { businessId } = await context.params;
  const body = await request.json();
  const values = validateProduct(body);
  if ("error" in values) return NextResponse.json({ error: values.error }, { status: 400 });
  const category = await categoryId(body.category_slug);
  if (!category) return NextResponse.json({ error: "Please choose a valid product category." }, { status: 400 });

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const access = await eligibleBusiness(businessId, user.id, client);
    if ("error" in access) { await client.query("ROLLBACK"); return NextResponse.json({ error: access.error }, { status: access.status }); }

    const quota = await client.query(
      `INSERT INTO business_daily_product_posts(business_id,posting_date,posts_count)
       VALUES($1,(now() AT TIME ZONE 'Africa/Nairobi')::date,0)
       ON CONFLICT(business_id,posting_date) DO UPDATE SET updated_at=now()
       RETURNING posts_count`,
      [businessId]
    );
    if (quota.rows[0].posts_count >= 100) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "This shop has reached its limit of 100 new products today. You can edit existing products now or add new ones after midnight Kenya time.", daily_limit: 100, posts_used: 100 }, { status: 429 });
    }

    // The agreed product cap is 100 new posts per shop per Kenya calendar day; no lifetime plan listing cap is applied here.

    const slug = values.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) + "-" + Math.random().toString(36).slice(2, 6);
    const result = await client.query(
      `INSERT INTO products(business_id,category_id,title,slug,description,price_kes,old_price_kes,stock_quantity,availability_status,status)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'draft') RETURNING *`,
      [businessId, category, values.title, slug, String(body.description || ""), values.price, values.oldPrice, values.stock, values.availabilityStatus]
    );
    for (let i = 0; i < values.images.length; i++)
      await client.query("INSERT INTO product_images(product_id,image_url,sort_order) VALUES($1,$2,$3)", [result.rows[0].id, values.images[i], i]);
    await client.query(
      `INSERT INTO business_daily_product_posts(business_id,posting_date,posts_count)
       VALUES($1,(now() AT TIME ZONE 'Africa/Nairobi')::date,1)
       ON CONFLICT(business_id,posting_date) DO UPDATE SET posts_count=business_daily_product_posts.posts_count+1,updated_at=now()`,
      [businessId]
    );
    await client.query("COMMIT");
    return NextResponse.json({ product: result.rows[0], image_count: values.images.length, daily_limit: 100, posts_used: quota.rows[0].posts_count + 1 }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Product creation failed", error);
    return NextResponse.json({ error: "Product could not be saved. Please try again." }, { status: 500 });
  } finally { client.release(); }
}

export async function PUT(request: NextRequest, context: { params: Promise<{ businessId: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { businessId } = await context.params;
  const body = await request.json();
  const productId = String(body.product_id || "");
  if (!productId) return NextResponse.json({ error: "Product ID is required." }, { status: 400 });
  const values = validateProduct(body);
  if ("error" in values) return NextResponse.json({ error: values.error }, { status: 400 });
  const category = await categoryId(body.category_slug);
  if (!category) return NextResponse.json({ error: "Please choose a valid product category." }, { status: 400 });

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const access = await eligibleBusiness(businessId, user.id, client);
    if ("error" in access) { await client.query("ROLLBACK"); return NextResponse.json({ error: access.error }, { status: access.status }); }
    const updated = await client.query(
      `UPDATE products SET category_id=$3,title=$4,description=$5,price_kes=$6,old_price_kes=$7,stock_quantity=$8,availability_status=$9,updated_at=now()
       WHERE id=$1 AND business_id=$2 AND status<>'removed' RETURNING *`,
      [productId, businessId, category, values.title, String(body.description || ""), values.price, values.oldPrice, values.stock, values.availabilityStatus]
    );
    if (!updated.rowCount) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Product not found." }, { status: 404 }); }
    await client.query("DELETE FROM product_images WHERE product_id=$1", [productId]);
    for (let i = 0; i < values.images.length; i++)
      await client.query("INSERT INTO product_images(product_id,image_url,sort_order) VALUES($1,$2,$3)", [productId, values.images[i], i]);
    await client.query("COMMIT");
    return NextResponse.json({ product: updated.rows[0], image_count: values.images.length, daily_limit: 100, posts_used: null });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Product update failed", error);
    return NextResponse.json({ error: "Product could not be updated. Please try again." }, { status: 500 });
  } finally { client.release(); }
}

export async function GET(_: Request, context: { params: Promise<{ businessId: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { businessId } = await context.params;
  const owned = await db.query("SELECT id FROM businesses WHERE id=$1 AND owner_user_id=$2", [businessId, user.id]);
  if (!owned.rowCount) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const products = await db.query(
    `SELECT p.id,p.title,p.description,p.price_kes,p.old_price_kes,p.stock_quantity,p.availability_status,p.status,p.created_at,c.slug AS category_slug,
      COALESCE((SELECT json_agg(pi.image_url ORDER BY pi.sort_order) FROM product_images pi WHERE pi.product_id=p.id),'[]'::json) AS images
     FROM products p LEFT JOIN categories c ON c.id=p.category_id
     WHERE p.business_id=$1 ORDER BY p.created_at DESC`, [businessId]
  );
  return NextResponse.json({ products: products.rows });
}
