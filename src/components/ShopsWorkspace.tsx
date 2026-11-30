"use client";\nimport GuestChatButton from "@/components/GuestChatButton";
import {useEffect,useState} from "react";
type Shop={id:string;name:string;description:string|null;phone:string|null;county:string|null;town:string|null;address:string|null;verification_status:string;active_products:number;distance_km:number|null};
export default function ShopsWorkspace({locationCoords,initialQuery=""}:{locationCoords:{lat:number;lng:number}|null;initialQuery?:string}){
 const [shops,setShops]=useState<Shop[]>([]),[q,setQ]=useState(initialQuery),[town,setTown]=useState(""),[error,setError]=useState("");
 async function load(search=q){const p=new URLSearchParams();if(search)p.set("q",search);if(town)p.set("town",town);if(locationCoords){p.set("lat",String(locationCoords.lat));p.set("lng",String(locationCoords.lng));p.set("radius","10");}const r=await fetch("/api/marketplace/businesses?"+p.toString(),{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load shops");setShops(d.businesses||[]);}
 useEffect(()=>{setQ(initialQuery);load(initialQuery).catch(e=>setError(e.message));},[locationCoords,initialQuery]);
 async function shareLocation(id:string){
  if(!navigator.geolocation){setError("Location is not available in this browser.");return;}
  navigator.geolocation.getCurrentPosition(async position=>{
   try{
    const r=await fetch("/api/conversations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({business_id:id})});
    if(r.status===401){window.location.assign("/auth/sign-in");return;}
    const d=await r.json();if(!r.ok||!d.conversation_id)throw new Error(d.error||"Could not open shop chat.");
    const mapUrl="https://www.google.com/maps?q="+position.coords.latitude+","+position.coords.longitude;
    const sent=await fetch("/api/conversations/"+d.conversation_id+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body:"📍 I have chosen to share my current location with you: "+mapUrl})});
    const data=await sent.json();if(!sent.ok)throw new Error(data.error||"Could not share your location.");
    window.location.assign("/messages");
   }catch(e){setError(e instanceof Error?e.message:"Could not share your location.");}
  },e=>setError(e.code===1?"Location permission was denied. No location was shared.":"Could not get your location. Please try again."),{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
 }
 async function chat(id:string){try{const r=await fetch("/api/conversations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({business_id:id})});if(r.status===401){window.location.assign("/auth/sign-in");return;}const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not start chat");window.location.assign("/messages");}catch(e){setError(e instanceof Error?e.message:"Could not start chat");}}
 return <div className="shops-workspace"><div className="filters"><input placeholder="Search businesses…" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==="Enter"&&load()}/><input placeholder="Town e.g. Gilgil" value={town} onChange={e=>setTown(e.target.value)} onKeyDown={e=>e.key==="Enter"&&load()}/><button className="outline-btn" onClick={()=>load()}>Search shops</button></div>{error&&<div className="auth-error">{error}</div>}{shops.length?shops.map(s=><article className="shop-row" key={s.id}><div className="shop-avatar">🏪</div><div className="grow"><b>{s.name}</b><p>{s.town||""}{s.county?", "+s.county:""} · {s.active_products} active products{s.distance_km!==null&&s.distance_km!==undefined?" · "+Number(s.distance_km).toFixed(1)+" km away":""}</p><span className={s.verification_status==="verified"?"verified":"status-pill"}>{s.verification_status==="verified"?"✓ Verified by agent":"Not yet verified"}</span>{s.description&&<p>{s.description}</p>}</div><div className="shop-actions"><GuestChatButton businessId={s.id} label="Chat with shop"/><button className="text-btn" onClick={()=>shareLocation(s.id)}>⌖ Share location</button></div></article>):<div className="empty">No active businesses are listed yet. Try another town or check back when local shops join.</div>}</div>;
}
