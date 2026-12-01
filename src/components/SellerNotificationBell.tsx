"use client";
import {useEffect,useState} from "react";
type Notice={id:string;type:string;title:string;body:string|null;reference_type:string|null;reference_id:string|null;read_at:string|null;created_at:string};
export default function SellerNotificationBell(){
 const [items,setItems]=useState<Notice[]>([]),[open,setOpen]=useState(false);
 async function load(){try{const r=await fetch("/api/notifications",{cache:"no-store"});if(!r.ok)return;const d=await r.json();setItems(d.notifications||[]);}catch{}}
 useEffect(()=>{load();const t=window.setInterval(load,15000);return()=>window.clearInterval(t);},[]);
 const unread=items.filter(n=>!n.read_at).length;
 async function openNotice(n:Notice){await fetch("/api/notifications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({notification_id:n.id})});setOpen(false);if(n.reference_type==="conversation"&&n.reference_id)window.location.assign("/messages?conversation_id="+encodeURIComponent(n.reference_id));else load();}
 return <div className="seller-notification-wrap"><button className="outline-btn seller-notification-button" onClick={()=>setOpen(v=>!v)}>🔔 Notifications {unread>0&&<i>{unread}</i>}</button>{open&&<div className="seller-notification-panel"><div className="seller-notification-head"><b>Notifications</b><button className="text-btn" onClick={async()=>{await fetch("/api/notifications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({all:true})});load();}}>Mark all read</button></div>{items.length?items.slice(0,20).map(n=><button key={n.id} className={"seller-notification-item "+(!n.read_at?"unread":"")} onClick={()=>openNotice(n)}><b>{n.title}</b><span>{n.body}</span><small>{new Date(n.created_at).toLocaleString("en-KE",{dateStyle:"short",timeStyle:"short"})}</small></button>):<p>No notifications yet.</p>}</div>}</div>;
}
