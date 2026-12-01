"use client";
import { useCallback,useEffect,useState } from "react";

type Conversation={id:string;business_id:string;business_name:string;buyer_name?:string|null;buyer_phone?:string|null;product_title:string|null;last_message:string|null;unread_count:number};
type Message={id:string;sender_user_id:string;body:string;created_at:string;read_at:string|null;is_mine:boolean};
function MessageBody({body}:{body:string}){const match=body.match(/https:\/\/www\.google\.com\/maps\?q=\S+/);if(!match)return <>{body}</>;return <>{body.slice(0,match.index)}<a href={match[0]} target="_blank" rel="noreferrer">View shared location on map ↗</a>{body.slice((match.index||0)+match[0].length)}</>;}
export default function MessagesWorkspace(){
 const [items,setItems]=useState<Conversation[]>([]),[active,setActive]=useState(""),[messages,setMessages]=useState<Message[]>([]),[text,setText]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{try{const r=await fetch("/api/conversations",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load conversations");setItems(d.conversations||[]);const requested=new URLSearchParams(window.location.search).get("conversation_id")||"";setActive(old=>old||requested||d.conversations?.[0]?.id||"");}catch(e){setError(e instanceof Error?e.message:"Unable to load messages");}},[]);
 useEffect(()=>{load();},[load]);
 const loadMessages=useCallback(async(id:string)=>{if(!id)return;try{const r=await fetch("/api/conversations/"+id+"/messages",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load chat");setMessages(d.messages||[]);}catch(e){setError(e instanceof Error?e.message:"Unable to load chat");}},[]);
 useEffect(()=>{loadMessages(active);},[active,loadMessages]);
 useEffect(()=>{if(!active)return;const timer=window.setInterval(()=>loadMessages(active),5000);return()=>window.clearInterval(timer);},[active,loadMessages]);
 async function send(e:React.FormEvent){e.preventDefault();if(!text.trim()||!active||busy)return;setBusy(true);setError("");try{const r=await fetch("/api/conversations/"+active+"/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body:text.trim()})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Message could not be sent");setText("");await loadMessages(active);await load();}catch(e){setError(e instanceof Error?e.message:"Message could not be sent");}finally{setBusy(false);}}
 return <div className="chat-layout">
  <div className="chat-list"><b>Conversations</b>{items.length===0&&<p className="chat-empty">No conversations yet. Open a shop or product and start a chat.</p>}{items.map(c=><button key={c.id} className={"conversation "+(active===c.id?"active":"")} onClick={()=>setActive(c.id)}><span className="avatar">🏪</span><span className="conversation-copy"><b>{c.business_name}</b><small>{c.buyer_name?("Buyer: "+c.buyer_name+(c.buyer_phone?" · "+c.buyer_phone:"")+" · "):""}{c.product_title||c.last_message||"Start a conversation"}</small></span>{c.unread_count>0&&<i>{c.unread_count}</i>}</button>)}</div>
  <div className="chat-window">{active?<>
   <div className="chat-title"><span className="avatar">🏪</span><div><b>{items.find(c=>c.id===active)?.business_name}</b><small>Biashara Pass direct chat</small></div></div>
   <div className="product-context"><b>Product: {items.find(c=>c.id===active)?.product_title||"Shop conversation"}</b><span>Keep payments and meetups safe. Verify the shop before paying.</span></div>
   <div className="chat-messages">{messages.map(m=><div key={m.id} className={"bubble "+(m.is_mine?"mine":"theirs")}><MessageBody body={m.body}/><small>{new Date(m.created_at).toLocaleString("en-KE",{dateStyle:"short",timeStyle:"short"})}{m.read_at?" · Read":""}</small></div>)}</div>
   <form className="chat-compose" onSubmit={send}><input value={text} onChange={e=>setText(e.target.value)} placeholder="Write a message…" maxLength={4000}/><button disabled={busy||!text.trim()}>{busy?"Sending…":"Send"}</button></form>
  </>:<div className="chat-empty chat-empty-main">Sign in and start a conversation with a local business. Your chats will appear here.</div>}
  {error&&<p className="auth-error chat-error">{error}</p>}<small className="chat-disclaimer">Never share your PIN or password. Report suspicious conversations to the platform team.</small></div>
 </div>;
}
