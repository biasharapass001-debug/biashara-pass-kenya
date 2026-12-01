"use client";
import {useState} from "react";
export default function GuestChatButton({businessId,productId,label="Chat with seller",className="outline-btn"}:{businessId:string;productId?:string;label?:string;className?:string}){
 const [open,setOpen]=useState(false),[name,setName]=useState(""),[phone,setPhone]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function start(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{
  const r=await fetch("/api/conversations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({business_id:businessId,product_id:productId||null,guest_chat:true,buyer_name:name,buyer_phone:phone})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not start chat.");
  if(!d.access_token)throw new Error("A secure chat link could not be created.");
  window.location.assign("/messages/guest?conversation_id="+encodeURIComponent(d.conversation_id)+"#access_token="+encodeURIComponent(d.access_token));
 }catch(e){setError(e instanceof Error?e.message:"Could not start chat.");setBusy(false);}}
 return <><button type="button" className={className} onClick={e=>{e.stopPropagation();setOpen(true)}}>{label}</button>{open&&<div className="modal-backdrop" onClick={()=>setOpen(false)}><form className="modal" onSubmit={start} onClick={e=>e.stopPropagation()}><button type="button" className="close" onClick={()=>setOpen(false)}>×</button><span className="eyebrow green">CHAT DIRECTLY WITH THE SHOP</span><h2>No account needed</h2><p>Enter your name and phone number so the seller knows who is messaging. Your private chat link will let you return to this conversation.</p><label>Your name<input required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name"/></label><label>Phone number<input required type="tel" minLength={9} maxLength={20} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+254 7XX XXX XXX"/></label>{error&&<p className="auth-error">{error}</p>}<button className="primary-btn" disabled={busy}>{busy?"Opening chat…":"Continue to chat"}</button><small>Do not share your M-Pesa PIN, passwords or verification codes.</small></form></div>}</>;
}
