"use client";
import {useEffect,useState} from "react";
type Favourite={product_id:string|null;product_title:string|null;price_kes:string|null;business_id:string|null;business_name:string|null;town:string|null};
export default function FavouritesWorkspace(){const [items,setItems]=useState<Favourite[]>([]),[error,setError]=useState("");
 async function load(){const r=await fetch("/api/favourites",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Sign in to see your favourites");setItems(d.favourites||[]);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function remove(f:Favourite){const r=await fetch("/api/favourites",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({product_id:f.product_id,business_id:f.product_id?null:f.business_id})});if(!r.ok){const d=await r.json();setError(d.error||"Could not remove favourite");return;}setItems(old=>old.filter(x=>x!==f));}
 return <div>{error&&<div className="auth-error">{error} <a href="/auth/sign-in">Sign in</a></div>}{items.length?items.map((f,i)=><article className="shop-row" key={i}><div className="shop-avatar">{f.product_id?"🛍️":"🏪"}</div><div className="grow"><b>{f.product_title||f.business_name}</b><p>{f.product_id?"KES "+Number(f.price_kes||0).toLocaleString("en-KE"):f.town||"Local business"}</p></div><button className="outline-btn" onClick={()=>remove(f)}>Remove</button></article>):!error&&<div className="empty">You have not saved any shops or products yet.</div>}</div>;
}
