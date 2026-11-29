"use client";
import {useRef,useState} from "react";

type ContractRow = {id:string;contract_reference?:string|null;title?:string|null;recipient_name?:string|null;status?:string|null};
export default function DirectorSigningModal({contract,onClose,onSigned}:{contract:ContractRow;onClose:()=>void;onSigned:()=>void}){
 const canvasRef=useRef<HTMLCanvasElement|null>(null);
 const drawing=useRef(false);
 const [hasInk,setHasInk]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 function point(e:React.PointerEvent<HTMLCanvasElement>){const c=canvasRef.current!;const r=c.getBoundingClientRect();return {x:(e.clientX-r.left)*(c.width/r.width),y:(e.clientY-r.top)*(c.height/r.height)};}
 function start(e:React.PointerEvent<HTMLCanvasElement>){const c=canvasRef.current;if(!c)return;e.preventDefault();c.setPointerCapture(e.pointerId);const p=point(e);const ctx=c.getContext("2d");if(!ctx)return;ctx.strokeStyle="#172554";ctx.lineWidth=2.4;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(p.x,p.y);drawing.current=true;}
 function move(e:React.PointerEvent<HTMLCanvasElement>){if(!drawing.current)return;e.preventDefault();const p=point(e);const ctx=canvasRef.current?.getContext("2d");if(!ctx)return;ctx.lineTo(p.x,p.y);ctx.stroke();setHasInk(true);}
 function end(){drawing.current=false;}
 function clear(){const c=canvasRef.current;if(c)c.getContext("2d")?.clearRect(0,0,c.width,c.height);setHasInk(false);}
 async function submit(){const c=canvasRef.current;if(!c||!hasInk){setError("Please draw the Director signature first.");return;}setBusy(true);setError("");try{const signature_data=c.toDataURL("image/png");const res=await fetch("/api/admin/console",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"contract_director_sign",id:contract.id,signature_data})});const d=await res.json();if(!res.ok)throw new Error(d.error||"Could not sign contract");onSigned();}catch(e){setError(e instanceof Error?e.message:"Could not sign contract");}finally{setBusy(false);}}
 return <div className="admin-modal-backdrop" onClick={onClose}><section className="admin-modal" onClick={e=>e.stopPropagation()}>
  <button type="button" className="admin-modal-close" onClick={onClose}>×</button>
  <span className="eyebrow green">FINAL ADMIN APPROVAL</span><h2>Director signature</h2>
  <p className="admin-muted">{contract.contract_reference||contract.id} · {contract.title||"Contract"} · {contract.recipient_name||"Recipient"}</p>
  <div className="admin-note">The permanent blue company stamp will be generated and applied automatically only after this signature is saved. The stamp date is the actual signing date.</div>
  <label>DIRECTOR SIGNATURE</label>
  <canvas ref={canvasRef} width={900} height={260} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerLeave={end} style={{display:"block",width:"100%",height:150,border:"1px dashed #9ca3af",borderRadius:12,background:"#fff",touchAction:"none"}} />
  <div className="admin-modal-actions"><button type="button" className="outline-btn" onClick={clear}>Clear signature</button><button type="button" className="outline-btn" onClick={onClose}>Cancel</button><button type="button" className="primary-btn" disabled={busy||!hasInk} onClick={submit}>{busy?"Saving…":"Sign & apply company stamp"}</button></div>
  {error&&<div className="auth-error">{error}</div>}
 </section></div>;
}
