"use client";
import SellerNotificationBell from "@/components/SellerNotificationBell";
import {useEffect,useState} from "react";

type Business={id:string;name:string;county:string;town:string;phone?:string;registration_type?:string;status:string;verification_status:string;product_count:number;subscription_status:string|null;subscription_expires_at:string|null;subscription_is_trial:boolean;subscription_active:boolean;suspension_reason:string|null;daily_posts_used:number;daily_posts_limit:number};
type Category={id:string;name:string;slug:string};
type Product={id:string;title:string;description:string|null;price_kes:string;old_price_kes:string|null;stock_quantity:number;availability_status:string;status:string;category_slug:string|null;images:string[]};

async function compressImage(file:File):Promise<string>{
 const src=await new Promise<HTMLImageElement>((resolve,reject)=>{const url=URL.createObjectURL(file);const img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Could not read an image."))};img.src=url});
 const scale=Math.min(1,1200/Math.max(src.width,src.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(src.width*scale));canvas.height=Math.max(1,Math.round(src.height*scale));const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Image compression is unavailable.");ctx.drawImage(src,0,0,canvas.width,canvas.height);return canvas.toDataURL("image/jpeg",.76);
}
const money=(n:number)=>"KES "+n.toLocaleString("en-KE");

export default function VendorWorkspace(){
 const [businesses,setBusinesses]=useState<Business[]>([]),[selected,setSelected]=useState(""),[products,setProducts]=useState<Product[]>([]),[categories,setCategories]=useState<Category[]>([]),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const [name,setName]=useState(""),[county,setCounty]=useState("Nakuru"),[town,setTown]=useState("Gilgil"),[phone,setPhone]=useState(""),[address,setAddress]=useState(""),[description,setDescription]=useState(""),[paymentPhone,setPaymentPhone]=useState(""),[paymentAmount,setPaymentAmount]=useState("");
 const [editingId,setEditingId]=useState<string|null>(null),[title,setTitle]=useState(""),[categorySlug,setCategorySlug]=useState(""),[price,setPrice]=useState(""),[oldPrice,setOldPrice]=useState(""),[stock,setStock]=useState("1"),[availabilityStatus,setAvailabilityStatus]=useState("in_stock"),[productDescription,setProductDescription]=useState(""),[images,setImages]=useState<string[]>([]);
 const shop=businesses.find(b=>b.id===selected),canManage=!!shop&&shop.status==="active"&&shop.verification_status==="verified"&&shop.subscription_active;
 const postsUsed=Number(shop?.daily_posts_used||0),postsLimit=100,postsRemaining=Math.max(0,postsLimit-postsUsed);
 const discount=Number(oldPrice)>Number(price)&&Number(price)>0?Math.round((1-Number(price)/Number(oldPrice))*100):0;

 async function loadBusinesses(){const r=await fetch("/api/my/businesses",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load your shops");setBusinesses(d.businesses||[]);if(!selected&&d.businesses?.[0])setSelected(d.businesses[0].id)}
 async function loadProducts(id:string){const r=await fetch("/api/businesses/"+id+"/products",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load products");setProducts(d.products||[])}
 useEffect(()=>{loadBusinesses().catch(e=>setError(e.message));fetch("/api/categories",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load categories");setCategories(d.categories||[]);if(d.categories?.[0])setCategorySlug(d.categories[0].slug)}).catch(e=>setError(e.message))},[]);
 useEffect(()=>{if(!selected){setProducts([]);return}loadProducts(selected).catch(e=>setError(e.message))},[selected]);

 async function register(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/businesses",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,county,town,phone,address,description})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Business registration failed");setName("");setPhone("");setAddress("");await loadBusinesses();setSelected(d.business.id);setNotice("Shop registered. It is now awaiting field-agent verification.")}catch(e){setError(e instanceof Error?e.message:"Unable to register shop")}finally{setBusy(false)}}

 async function sendMpesaPrompt(){
  if(!shop)return;
  if(!paymentPhone.trim()){setError("Enter the M-Pesa phone number that should receive the payment prompt.");return;}
  if(!paymentAmount.trim()||!Number.isSafeInteger(Number(paymentAmount))||Number(paymentAmount)<1){setError("Enter the amount you want to pay in Kenyan shillings.");return;}
  setBusy(true);setError("");setNotice("");
  try{
   const r=await fetch("/api/payments/mpesa/stkpush",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({business_id:shop.id,phone:paymentPhone.trim(),amount_kes:paymentAmount})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not send M-Pesa prompt");
   const checkoutRequestId=String(d.checkout_request_id||"");
   if(!checkoutRequestId)throw new Error("Safaricom did not return a checkout reference. Please try again.");
   setNotice("Safaricom accepted the KES "+Number(d.amount_kes).toLocaleString("en-KE")+" request. Waiting for confirmation from your phone…");
   for(let attempt=0;attempt<25;attempt++){
    await new Promise(resolve=>setTimeout(resolve,3000));
    const statusResponse=await fetch("/api/payments/mpesa/status?checkout_request_id="+encodeURIComponent(checkoutRequestId),{cache:"no-store"});
    const statusData=await statusResponse.json();
    if(!statusResponse.ok)throw new Error(statusData.error||"Could not check M-Pesa payment status.");
    if(statusData.status==="success"){
     await loadBusinesses();
     setNotice("M-Pesa payment confirmed. Your business subscription is active.");
     return;
    }
    if(statusData.status==="failed"){
     const code=String(statusData.result_code||"");
     let detail=String(statusData.result_description||"The payment was not completed.");
     if(code==="1037")detail="Safaricom could not reach the phone number. Make sure the Safaricom SIM is on, has signal, and is not busy with another call or USSD session. Then retry, or use another active Safaricom M-PESA number.";
     else if(code==="1032")detail="The M-PESA request was cancelled on the phone. You can try again when ready.";
     else if(code==="1")detail="The M-PESA account did not have enough balance for this payment.";
     throw new Error("M-Pesa payment failed: "+detail);
    }
   }
   setNotice("The request is still awaiting Safaricom's final confirmation. Do not submit another payment yet. Check your phone and refresh this page shortly.");
  }catch(e){setError(e instanceof Error?e.message:"Could not start or verify M-Pesa payment");}
  finally{setBusy(false);}
 }
 async function publishProduct(id:string){if(!selected)return;setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/businesses/"+selected+"/products/"+id+"/publish",{method:"POST"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not publish product");await loadProducts(selected);setNotice("Product is now visible in the marketplace.")}catch(e){setError(e instanceof Error?e.message:"Could not publish product")}finally{setBusy(false)}}
 async function chooseImages(files:FileList|null){if(!files)return;const picked=Array.from(files);if(images.length+picked.length>5){setError("You can add up to 5 photos per product.");return}if(picked.some(f=>!f.type.startsWith("image/"))){setError("Please select image files only.");return}try{const added=await Promise.all(picked.map(compressImage));setImages(prev=>[...prev,...added]);setError("")}catch(e){setError(e instanceof Error?e.message:"Could not process images.")}}
 function resetEditor(){setEditingId(null);setTitle("");setPrice("");setOldPrice("");setStock("1");setAvailabilityStatus("in_stock");setProductDescription("");setImages([]);if(categories[0])setCategorySlug(categories[0].slug)}
 function startEdit(p:Product){setEditingId(p.id);setTitle(p.title);setCategorySlug(p.category_slug||categories[0]?.slug||"");setPrice(String(p.price_kes));setOldPrice(p.old_price_kes?String(p.old_price_kes):"");setStock(String(p.stock_quantity));setAvailabilityStatus(p.availability_status||"in_stock");setProductDescription(p.description||"");setImages(p.images||[]);setError("");setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
 async function saveProduct(e:React.FormEvent){e.preventDefault();if(!selected)return;if(!categorySlug){setError("Please select a category.");return}if(oldPrice&&Number(oldPrice)<=Number(price)){setError("Original price must be higher than the new selling price.");return}setBusy(true);setError("");setNotice("");try{const editing=!!editingId;const r=await fetch("/api/businesses/"+selected+"/products",{method:editing?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({product_id:editingId,title,category_slug:categorySlug,price_kes:price,old_price_kes:oldPrice||null,stock_quantity:stock,availability_status:availabilityStatus,description:productDescription,images})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Product could not be saved");const count=images.length;resetEditor();await Promise.all([loadProducts(selected),loadBusinesses()]);setNotice(editing?"Product updated successfully. Your daily posting allowance was not used.":"Product saved as a draft with "+count+" photo(s). Daily posts used: "+(d.posts_used??"")+" / 100.")}catch(e){setError(e instanceof Error?e.message:"Unable to save product")}finally{setBusy(false)}}

 return <div className="vendor-workspace"><SellerNotificationBell/>
 {error&&<div className="auth-error">{error}</div>}{notice&&<p className="success">{notice}</p>}
 <div className="panel"><h3>Your registered shops</h3>{businesses.length?<><label className="vendor-label">Select a shop<select value={selected} onChange={e=>{setSelected(e.target.value);setPaymentPhone("");setPaymentAmount("");resetEditor()}}>{businesses.map(b=><option key={b.id} value={b.id}>{b.name} · {b.town}</option>)}</select></label>{businesses.map(b=><div className="vendor-status" key={b.id}><b>{b.name}</b><span>{b.county} · {b.town}</span><span className="status-pill">{b.status==="suspended"?"Suspended":b.status==="active"?"Active":"Pending approval"}</span><span className={b.verification_status==="verified"?"verified":"status-pill"}>{b.verification_status==="verified"?"Verified":"Awaiting verification"}</span></div>)}</>:<p>You have not registered a shop yet. Register your physical business below.</p>}</div>
 <div className="dashboard-grid">
 <form className="panel vendor-form" onSubmit={register}><h3>Register a business</h3><label>Business name<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Business phone<input required value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+254 7…"/></label><div className="form-grid"><label>County<input required value={county} onChange={e=>setCounty(e.target.value)}/></label><label>Town<input required value={town} onChange={e=>setTown(e.target.value)}/></label></div><label>Street / landmark<input value={address} onChange={e=>setAddress(e.target.value)}/></label><label>About your business<textarea value={description} onChange={e=>setDescription(e.target.value)}/></label><button className="primary-btn" disabled={busy}>{busy?"Saving…":"Register shop for verification"}</button></form>
 <div className="panel">
 <h3>{editingId?"Edit product":"Add a product"}</h3>
 {shop?.subscription_is_trial&&shop.subscription_active&&<div className="bp-trial-dashboard"><span className="eyebrow">FREE REGISTRATION OFFER</span><b>Your free trial is active</b><p>Your verified business can use product posting during the campaign. The trial ends on 10 December 2026 at 11:59 PM Kenya time.</p><small>No subscription payment is due before the offer ends.</small></div>}
 {shop&&shop.status!=="suspended"&&shop.verification_status==="verified"&&!shop.subscription_active&&<div className="vendor-access-locked" style={{borderColor:"#d69e36",background:"#fffaf0"}}>
  <b>{shop.subscription_is_trial?"Your free trial has ended":"Subscription payment required"}</b>
  <p>{shop.subscription_is_trial?"Your promotional trial ended on 10 December 2026. Complete a subscription payment to reactivate product posting.":"Your business has been verified. Complete the first-month subscription to activate product posting."}</p>
  <label>Amount to pay (KES)<input type="number" min="1" max="1000000" step="1" required value={paymentAmount} placeholder={shop.registration_type==="agent"?"e.g. 3000":"e.g. 2000"} onChange={e=>setPaymentAmount(e.target.value)}/><small>Enter the exact amount you intend to pay. Admin will see the amount confirmed by Safaricom.</small></label>
  <label>Number to receive the M-Pesa prompt<input type="tel" inputMode="tel" autoComplete="tel" required value={paymentPhone} onChange={e=>setPaymentPhone(e.target.value)} placeholder="Enter 07XXXXXXXX or 2547XXXXXXXX"/><small>Enter the M-Pesa number that should receive the STK prompt. It can be different from your business contact number.</small></label>
  <button type="button" className="primary-btn" disabled={busy} onClick={sendMpesaPrompt}>{busy?"Sending prompt…":"Pay with M-Pesa"}</button>
  <small>Renewals are KES 2,000 for both Direct and Agent-registered businesses. Posting unlocks only after payment confirmation.</small>
 </div>}
 {shop&&!canManage&&<div className="vendor-access-locked"><b>{shop.status==="suspended"?"Shop suspended":shop.subscription_active?"Awaiting Admin approval":"Subscription / approval required"}</b><p>{shop.status==="suspended"?(shop.suspension_reason||"Your shop has been suspended by Admin. Contact support for assistance."):"Your shop is not yet approved with an active subscription. Product creation, editing and publishing are disabled until Admin approval and payment activation."}</p><small>Verification: {shop.verification_status} · Subscription: {shop.subscription_active?"Active":"Inactive"}</small></div>}
 {shop&&canManage&&<div className="daily-post-meter"><div><b>Daily new product posts</b><strong>{postsUsed} / {postsLimit}</strong></div><div className="daily-post-track"><i style={{width:Math.min(100,postsUsed)+"%"}}/></div><small>{postsRemaining} new product{postsRemaining===1?"":"s"} remaining today · resets at midnight Kenya time. Editing products is unlimited.</small></div>}
 {selected?<form className="vendor-form" onSubmit={saveProduct}>
 <label>Product name<input required value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label>Category<select required value={categorySlug} onChange={e=>setCategorySlug(e.target.value)}><option value="">Choose a category</option>{categories.map(c=><option key={c.id} value={c.slug}>{c.name}</option>)}</select></label>
 <div className="form-grid"><label>New selling price (KES)<input required type="number" min="1" step="1" value={price} onChange={e=>setPrice(e.target.value)}/></label><label>Original price (KES) · optional<input type="number" min="1" step="1" value={oldPrice} onChange={e=>setOldPrice(e.target.value)} placeholder="Leave blank for no discount"/></label></div>
 {discount>0&&<div className="discount-preview"><b>{discount}% OFF</b><span>Save {money(Number(oldPrice)-Number(price))}</span><strong>{money(Number(price))} <del>{money(Number(oldPrice))}</del></strong></div>}
 <label>Product availability<select value={availabilityStatus} onChange={e=>{const value=e.target.value;setAvailabilityStatus(value);if(value==="out_of_stock"||value==="coming_soon")setStock("0");else if(Number(stock)<=0)setStock("1")}}><option value="in_stock">In stock</option><option value="out_of_stock">Out of stock</option><option value="coming_soon">Coming soon</option></select><small>Choose what buyers should see. You can change this any time when editing the product.</small></label>{availabilityStatus==="in_stock"&&<label>Available quantity<input type="number" min="1" value={stock} onChange={e=>setStock(e.target.value)}/></label>}
 <label>Description<textarea value={productDescription} onChange={e=>setProductDescription(e.target.value)} placeholder="Describe size, condition, colour and other details…"/></label>
 <div className="product-photo-field"><div><b>Product photos</b><small>Add up to 5 clear photos. Existing photos remain when editing unless removed.</small></div><label className="photo-upload"><input type="file" accept="image/*" multiple disabled={images.length>=5} onChange={e=>{chooseImages(e.target.files);e.currentTarget.value=""}}/><span>＋ Add photos</span></label>{images.length>0&&<div className="photo-preview-grid">{images.map((src,i)=><div className="photo-preview" key={i}><img src={src} alt={"Product photo "+(i+1)}/><button type="button" aria-label="Remove photo" onClick={()=>setImages(prev=>prev.filter((_,n)=>n!==i))}>×</button><small>{i===0?"Main photo":"Photo "+(i+1)}</small></div>)}</div>}<small>{images.length} of 5 photos selected</small></div>
 <button className="primary-btn" disabled={busy||!canManage||!categories.length||(!editingId&&postsRemaining<=0)}>{busy?"Saving…":editingId?"Save product changes":postsRemaining<=0?"Daily limit reached":"Save new product draft"}</button>
 {editingId&&<button type="button" className="outline-btn" disabled={busy} onClick={resetEditor}>Cancel editing</button>}
 </form>:<p>Register or select a shop before adding products.</p>}
 <h3 className="inventory-heading">Your product listings</h3>
 {products.length?products.map(p=><div className="inventory-row" key={p.id}>{p.images?.[0]&&<img className="inventory-thumb" src={p.images[0]} alt=""/>}<span className="inventory-product-copy"><b>{p.title}</b><small>{money(Number(p.price_kes))}{p.old_price_kes?" · Was "+money(Number(p.old_price_kes)):""} · {p.availability_status==="coming_soon"?"Coming soon":p.availability_status==="out_of_stock"?"Out of stock":"In stock"}</small></span><span className="status-pill">{p.status}</span>{canManage&&<button className="outline-btn" disabled={busy} onClick={()=>startEdit(p)}>Edit</button>}{canManage&&p.status==="draft"&&<button className="outline-btn" disabled={busy} onClick={()=>publishProduct(p.id)}>Publish</button>}</div>):<p>No products listed yet.</p>}
 </div></div>
 <div className="notice">Business Pass renewals are KES 2,000 per 30 days. Once Admin verifies your shop, the M-Pesa payment option appears here if your subscription is inactive. Product posting unlocks only after Safaricom confirms payment.</div>
 </div>;
}