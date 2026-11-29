"use client";

import { useEffect, useState, FormEvent } from "react";
import { useParams } from "next/navigation";

type Review = { id:string; rating:number; comment:string; created_at:string; customer_name:string };
type Product = { id:string; title:string; description:string; price_kes:string; old_price_kes:string|null; stock_quantity:number; business_id:string; business_name:string; town:string; county:string; phone:string|null; latitude:number|null; longitude:number|null; verification_status:string; category:string; images:string[] };

export default function ProductDetailPage() {
  const params=useParams<{productId:string}>();
  const productId=params.productId;
  const [product,setProduct]=useState<Product|null>(null);
  const [reviews,setReviews]=useState<Review[]>([]);
  const [average,setAverage]=useState("0");
  const [reviewCount,setReviewCount]=useState(0);
  const [rating,setRating]=useState(5);
  const [comment,setComment]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [photo,setPhoto]=useState(0);


  async function load(){
    setLoading(true);
    try {
      const r=await fetch("/api/marketplace/products/"+productId+"/reviews",{cache:"no-store"});
      const d=await r.json();
      if(!r.ok)throw new Error(d.error||"Could not load this product.");
      setProduct(d.product);setReviews(d.reviews||[]);
      setAverage(String(d.summary?.average_rating??"0"));setReviewCount(Number(d.summary?.review_count??0));
    } catch(e){setError(e instanceof Error?e.message:"Could not load this product.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{if(productId)load();},[productId]);



  async function submitReview(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const r=await fetch("/api/marketplace/products/"+productId+"/reviews",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({rating,comment})});
      const d=await r.json();
      if(r.status===401){window.location.assign("/auth/sign-in");return;}
      if(!r.ok)throw new Error(d.error||"Could not post your review.");
      setComment("");setNotice("Your review has been posted.");await load();
    }catch(e){setError(e instanceof Error?e.message:"Could not post your review.");}
    finally{setSaving(false);}
  }

  if(loading)return <main className="app-shell"><header className="topbar"><a className="brand" href="/">BIASHARA <b>PASS</b></a></header><section className="content"><p>Loading product…</p></section></main>;
  if(!product)return <main className="app-shell"><header className="topbar"><a className="brand" href="/">BIASHARA <b>PASS</b></a></header><section className="content"><div className="empty">{error||"Product not found."}<p><a href="/">Back to marketplace</a></p></div></section></main>;

  const money=(n:string)=>"KES "+Number(n).toLocaleString("en-KE");
  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="/"><span className="brand-mark">B</span><span>BIASHARA <b>PASS</b><small>KENYA</small></span></a><div className="top-actions"><a className="outline-btn" href="/">Back to marketplace</a></div></header>
    <section className="content product-detail-page">
      <div className="product-detail-grid">
        <div className="product-gallery">
          <div className="product-main-photo">{product.images?.[photo]?<img src={product.images[photo]} alt={product.title}/>:<span>🛍️</span>}</div>
          {product.images?.length>1&&<div className="product-detail-thumbs">{product.images.map((src,i)=><button type="button" key={i} className={photo===i?"selected":""} onClick={()=>setPhoto(i)}><img src={src} alt={"Product photo "+(i+1)}/></button>)}</div>}
        </div>
        <div className="product-detail-info">
          <span className="eyebrow green">{product.category||"LOCAL PRODUCT"}</span>
          <h1>{product.title}</h1>
          <div className="product-rating-summary"><b>★ {average}</b><span>{reviewCount} buyer review{reviewCount===1?"":"s"}</span></div>
          <div className="product-detail-price">{money(product.price_kes)} {product.old_price_kes&&Number(product.old_price_kes)>Number(product.price_kes)&&<><del>{money(product.old_price_kes)}</del><span className="detail-discount-badge">{Math.round((1-Number(product.price_kes)/Number(product.old_price_kes))*100)}% OFF · Save {money(String(Number(product.old_price_kes)-Number(product.price_kes)))}</span></>}</div>
          <p>{product.description||"Contact the shop for more product information."}</p>
          <div className="product-stock">{product.stock_quantity>0?"✓ In stock":"Currently out of stock"}</div>
          <div className="product-shop-card"><b>{product.business_name}</b><span>{product.town}, {product.county}</span>{product.verification_status==="verified"&&<small>✓ Agent-verified business</small>}{product.phone&&<a href={"tel:"+product.phone}>Call shop</a>}<button className="primary-btn" onClick={async()=>{const r=await fetch("/api/conversations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({business_id:product.business_id,product_id:product.id})});if(r.status===401){window.location.assign("/auth/sign-in");return;}if(r.ok)window.location.assign("/messages");else window.alert("Could not start a chat. Please try again.");}}>Chat with seller</button><a className="outline-btn" href={product.latitude!==null&&product.longitude!==null?`https://www.google.com/maps/search/?api=1&query=${product.latitude},${product.longitude}`:`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([product.business_name,product.town,product.county,"Kenya"].filter(Boolean).join(", "))}`} target="_blank" rel="noopener noreferrer">⌖ Locate shop</a><small>Opens the shop location in Google Maps.</small></div>
        </div>
      </div>
      <section className="product-reviews-section">
        <div className="section-head"><div><span className="eyebrow green">CUSTOMER FEEDBACK</span><h2>Buyer reviews & comments</h2></div><strong>★ {average} · {reviewCount} reviews</strong></div>
        <form className="product-review-form" onSubmit={submitReview}>
          <h3>Share your experience</h3><p>Tell other buyers about this product. You can update your review by submitting again.</p>
          <label>Your rating</label><div className="rating-picker">{[1,2,3,4,5].map(n=><button type="button" key={n} className={n<=rating?"active":""} onClick={()=>setRating(n)} aria-label={n+" stars"}>★</button>)}</div>
          <label htmlFor="product-review-comment">Your comment</label><textarea id="product-review-comment" value={comment} onChange={e=>setComment(e.target.value)} minLength={2} maxLength={1200} required placeholder="What should other buyers know about this product?"/>
          {error&&<div className="auth-error">{error}</div>}{notice&&<p className="success">{notice}</p>}
          <button className="primary-btn" disabled={saving||comment.trim().length<2}>{saving?"Posting…":"Post review"}</button>
        </form>
        <div className="product-review-list">{reviews.length?reviews.map(r=><article className="product-review-card" key={r.id}><div><b>{r.customer_name||"Buyer"}</b><span>{"★".repeat(r.rating)}{"☆".repeat(5-r.rating)}</span></div><p>{r.comment}</p><small>{new Date(r.created_at).toLocaleDateString("en-KE",{year:"numeric",month:"short",day:"numeric"})}</small></article>):<div className="empty">No buyer reviews yet. Be the first to share your experience.</div>}</div>
      </section>
    </section>
  </main>;
}
