"use client";
import {useEffect,useRef,useState} from "react";

type Contract={id:string;contract_reference?:string;title:string;contract_type:string;body:string;status:string;recipient_name?:string|null;recipient_email?:string|null;recipient_phone?:string|null;invite_expires_at?:string|null;agent_signed_at?:string|null;agent_signature_key?:string|null;director_signed_at?:string|null;director_signature_key?:string|null;company_stamp_key?:string|null;stamp_applied_at?:string|null};
export default function PublicContractSigning({token}:{token:string}){
 const [contract,setContract]=useState<Contract|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[done,setDone]=useState(false);
 const [name,setName]=useState(""),[phone,setPhone]=useState(""),[accepted,setAccepted]=useState(false),[hasInk,setHasInk]=useState(false);
 const canvas=useRef<HTMLCanvasElement|null>(null),drawing=useRef(false);
 useEffect(()=>{fetch("/api/contracts/sign/"+encodeURIComponent(token),{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load contract");setContract(d.contract);setName(d.contract.recipient_name||"");setPhone(d.contract.recipient_phone||"");}).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[token]);
 function point(e:React.PointerEvent<HTMLCanvasElement>){const c=canvas.current!,r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*(c.width/r.width),y:(e.clientY-r.top)*(c.height/r.height)};}
 function start(e:React.PointerEvent<HTMLCanvasElement>){const c=canvas.current;if(!c)return;e.preventDefault();c.setPointerCapture(e.pointerId);const p=point(e),ctx=c.getContext("2d");if(!ctx)return;ctx.strokeStyle="#172554";ctx.lineWidth=3;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(p.x,p.y);drawing.current=true;}
 function move(e:React.PointerEvent<HTMLCanvasElement>){if(!drawing.current)return;e.preventDefault();const p=point(e),ctx=canvas.current?.getContext("2d");if(!ctx)return;ctx.lineTo(p.x,p.y);ctx.stroke();setHasInk(true);}
 function clear(){const c=canvas.current;c?.getContext("2d")?.clearRect(0,0,c.width,c.height);setHasInk(false);}
 async function submit(e:React.FormEvent){e.preventDefault();if(!hasInk){setError("Please sign in the signature box.");return;}setBusy(true);setError("");try{const r=await fetch("/api/contracts/sign/"+encodeURIComponent(token),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({full_name:name,phone,accept_terms:accepted,signature_data:canvas.current?.toDataURL("image/png")})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not submit signature");setDone(true);setContract(v=>v?{...v,status:"awaiting_admin",agent_signed_at:d.contract.agent_signed_at}:v);}catch(e){setError(e instanceof Error?e.message:"Could not submit signature");}finally{setBusy(false);}}
 if(loading)return <main className="public-contract-shell"><p>Loading agreement…</p></main>;
 if(error&&!contract)return <main className="public-contract-shell"><section className="public-contract-card"><h1>Contract link unavailable</h1><p>{error}</p><p>Please contact Biashara Pass Kenya for assistance.</p></section></main>;
 if(!contract)return null;
 const final=Boolean(contract.director_signed_at&&contract.company_stamp_key);
 return <main className="public-contract-shell"><article className="public-contract-card" id="contract-document">
  <header className="public-contract-header"><span>BIASHARA PASS KENYA</span><small>{contract.contract_reference||"CONTRACT"}</small></header>
  <h1>{contract.title}</h1><p className="public-contract-meta">{contract.contract_type==="agent"?"AGENT AGREEMENT":"BUSINESS OWNER AGREEMENT"} · {contract.status.replaceAll("_"," ").toUpperCase()}</p>
  <section className="public-contract-terms">{contract.body}</section>
  {final?<section className="public-contract-signatures"><div><h3>RECIPIENT SIGNATURE</h3><p>{contract.recipient_name}</p>{contract.agent_signature_key&&<img src={contract.agent_signature_key} alt="Recipient signature"/>}<small>Signed: {contract.agent_signed_at?new Date(contract.agent_signed_at).toLocaleString("en-KE"): "—"}</small></div><div><h3>DIRECTOR SIGNATURE</h3>{contract.director_signature_key&&<img src={contract.director_signature_key} alt="Director signature"/>}<small>Signed: {contract.director_signed_at?new Date(contract.director_signed_at).toLocaleString("en-KE"): "—"}</small></div><div className="public-company-stamp"><img src={contract.company_stamp_key!} alt="Biashara Pass Kenya official company stamp"/></div></section>:done||contract.agent_signed_at?<section className="public-contract-confirm"><h2>Signature submitted successfully</h2><p>Your signed agreement has been received by Biashara Pass Kenya. It is now awaiting the Director's signature. You may close this page.</p></section>:<form className="public-contract-sign-form" onSubmit={submit}>
   <h2>Complete and sign this agreement</h2><p>Read the full agreement above before signing. Your signature will be sent to Biashara Pass Kenya for Director approval.</p>
   <label>Full legal name<input required minLength={2} value={name} onChange={e=>setName(e.target.value)} /></label>
   <label>Phone number (optional)<input value={phone} onChange={e=>setPhone(e.target.value)} /></label>
   <label>Signature (use your finger or mouse)</label><canvas ref={canvas} width={1000} height={280} onPointerDown={start} onPointerMove={move} onPointerUp={()=>drawing.current=false} onPointerCancel={()=>drawing.current=false} style={{width:"100%",height:150,display:"block",background:"#fff",border:"1px dashed #94a3b8",borderRadius:10,touchAction:"none"}}/>
   <button type="button" className="public-secondary" onClick={clear}>Clear signature</button>
   <label className="public-accept"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> I confirm that I have read, understood and agree to the terms of this contract, and that this is my signature.</label>
   {error&&<p className="public-contract-error">{error}</p>}
   <button className="public-primary" disabled={busy||!accepted||!hasInk}>{busy?"Submitting…":"Submit signed agreement"}</button>
   {contract.invite_expires_at&&<small>This private link expires {new Date(contract.invite_expires_at).toLocaleString("en-KE")}.</small>}
  </form>}
  {final&&<div className="public-print-actions"><button className="public-primary" onClick={()=>window.print()}>Print / Save completed PDF</button><p>In the print window, choose “Save as PDF” to download a copy.</p></div>}
  <footer className="public-contract-footer">Biashara Pass Kenya · Keep a copy of your completed agreement.</footer>
 </article></main>;
}
