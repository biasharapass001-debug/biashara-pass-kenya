"use client";
import {useEffect,useState} from "react";
type Business={id:string;name:string;owner_name:string;owner_email:string;county:string;town:string;verification_status:string;status:string;created_at:string;paid_commission:string;pending_commission:string};
type Stats={businesses_registered?:number;weekly_registrations?:number;pending_verification?:number;verified_businesses?:number;paid_commission?:string;pending_commission?:string};
type VerificationBusiness={id:string;name:string;owner_name:string;owner_email:string;phone:string;county:string;town:string;address:string;description:string;verification_status:string;status:string;created_at:string;registered_by:string};
const money=(v:unknown)=>"KES "+Number(v||0).toLocaleString("en-KE");
export default function AgentWorkspace(){
 const [items,setItems]=useState<Business[]>([]),[stats,setStats]=useState<Stats>({});
 const [verificationItems,setVerificationItems]=useState<VerificationBusiness[]>([]),[verificationCounts,setVerificationCounts]=useState<{total?:number;pending?:number;verified?:number;rejected?:number}>({}),[decision,setDecision]=useState<VerificationBusiness|null>(null),[decisionReason,setDecisionReason]=useState("");
 const [name,setName]=useState(""),[ownerName,setOwnerName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[phone,setPhone]=useState(""),[county,setCounty]=useState("Nakuru"),[town,setTown]=useState("Gilgil"),[address,setAddress]=useState(""),[description,setDescription]=useState(""),[coords,setCoords]=useState<{latitude:number;longitude:number}|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 async function load(){const [r,v]=await Promise.all([fetch("/api/agent/businesses",{cache:"no-store"}),fetch("/api/agent/business-verification",{cache:"no-store"})]);const [d,q]=await Promise.all([r.json(),v.json()]);if(!r.ok)throw new Error(d.error||"Agent access required");if(!v.ok)throw new Error(q.error||"Could not load verification queue");setItems(d.businesses||[]);setStats(d.stats||{});setVerificationItems(q.businesses||[]);setVerificationCounts(q.counts||{});}
 async function saveVerification(status:"verified"|"rejected"){if(!decision)return;if(status==="rejected"&&!decisionReason.trim()){setError("Enter a reason for rejecting this business.");return;}setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/agent/business-verification",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:decision.id,status,reason:decisionReason})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Verification update failed");setDecision(null);setDecisionReason("");await load();setNotice(status==="verified"?"Business verified. Payment approval remains with Admin.":"Business verification rejected and reason recorded.");}catch(e){setError(e instanceof Error?e.message:"Verification update failed");}finally{setBusy(false);}}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{
  const r=await fetch("/api/agent/businesses",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,owner_name:ownerName,email,password,phone,county,town,address,description,latitude:coords?.latitude,longitude:coords?.longitude})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||"Registration failed");
  setName("");setOwnerName("");setEmail("");setPassword("");setPhone("");setAddress("");setDescription("");setCoords(null);await load();
  setNotice("Business registered and owner login created. Give the owner their email and the initial password you entered. They must change it on first login.");
 }catch(e){setError(e instanceof Error?e.message:"Registration failed");}finally{setBusy(false);}}
 return <div className="vendor-workspace">
  {error&&<div className="auth-error" role="alert">{error}</div>}{notice&&<p className="success" role="status">{notice}</p>}
  <div className="stats">
   <div className="stat-card"><small>Businesses registered</small><b>{stats.businesses_registered??items.length}</b><span>Businesses registered by you</span></div>\n   <div className="stat-card"><small>Weekly target</small><b>{Math.min(10,Number(stats.weekly_registrations??0))}/10</b><span>{Number(stats.weekly_registrations??0)>=10?"Weekly target achieved":"Monday–Sunday · Kenya time"}</span><div style={{height:7,background:"#e5e7eb",borderRadius:20,overflow:"hidden",marginTop:8}}><div style={{height:"100%",width:Math.min(100,Number(stats.weekly_registrations??0)*10)+"%",background:"#16834a"}}/></div></div>
   <div className="stat-card"><small>Awaiting verification</small><b>{stats.pending_verification??items.filter(x=>x.verification_status==="pending").length}</b><span>Your verification queue</span></div>
   <div className="stat-card"><small>Verified businesses</small><b>{stats.verified_businesses??0}</b><span>Approved shops</span></div>
   <div className="stat-card"><small>Pending commission</small><b>{money(stats.pending_commission)}</b><span>After successful first payments</span></div>
   <div className="stat-card"><small>Paid commission</small><b>{money(stats.paid_commission)}</b><span>Commission already paid</span></div>
  </div>
  <section className="panel" style={{marginBottom:22}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
    <div><span className="eyebrow green">BUSINESS OPERATIONS</span><h3 style={{margin:"6px 0"}}>Business Verification Centre</h3><p>Inspect business information and record a verification decision. Payment approval and subscription activation remain Admin-only.</p></div>
    <span className="status-pill">{verificationCounts.pending??0} pending</span>
   </div>
   <div className="stats" style={{margin:"14px 0"}}>
    <div className="stat-card"><small>My businesses</small><b>{verificationCounts.total??0}</b></div>
    <div className="stat-card"><small>Awaiting verification</small><b>{verificationCounts.pending??0}</b></div>
    <div className="stat-card"><small>Verified</small><b>{verificationCounts.verified??0}</b></div>
    <div className="stat-card"><small>Rejected</small><b>{verificationCounts.rejected??0}</b></div>
   </div>
   <div style={{display:"grid",gap:12}}>
    {verificationItems.map(b=><article key={b.id} style={{border:"1px solid #e5e7eb",borderRadius:14,padding:15,display:"grid",gap:8}}>
     <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><b>{b.name}</b><span className="status-pill">{b.verification_status}</span></div>
     <span>{b.owner_name||"Owner details unavailable"} · {b.owner_email||"No email"}</span>
     <small>{b.phone||"No phone"} · {b.town||"Town not supplied"}, {b.county||"County not supplied"}</small>
     {b.address&&<small>Address / landmark: {b.address}</small>}
     {b.description&&<small>{b.description}</small>}
     <small>You registered this business · {new Date(b.created_at).toLocaleDateString()}</small>
     <small>Account status: {b.status}. Verification does not approve payment or activate a subscription.</small>
     {b.verification_status!=="verified"&&<div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
      <button type="button" className="primary-btn" disabled={busy} onClick={()=>{setDecision(b);setDecisionReason("");}}>Verify</button>
      <button type="button" className="outline-btn" disabled={busy} onClick={()=>{setDecision(b);setDecisionReason("");}}>Reject</button>
     </div>}
    </article>)}
    {!verificationItems.length&&<p>No businesses are available for verification.</p>}
   </div>
   {decision&&<div role="dialog" aria-modal="true" aria-label="Business verification decision" style={{position:"relative",border:"1px solid #b9c9b9",borderRadius:14,padding:16,display:"grid",gap:10,background:"#f8fbf7"}}>
    <b>Review {decision.name}</b>
    <p>Confirm that the business details and physical premises have been checked. This action records your staff identity and time in the audit log.</p>
    <label>Rejection reason (required only if rejecting)<textarea value={decisionReason} onChange={e=>setDecisionReason(e.target.value)} maxLength={1000} placeholder="Explain what needs to be corrected"/></label>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
     <button type="button" className="primary-btn" disabled={busy} onClick={()=>saveVerification("verified")}>Verify business</button>
     <button type="button" className="outline-btn" disabled={busy||!decisionReason.trim()} onClick={()=>saveVerification("rejected")}>Reject with reason</button>
     <button type="button" className="outline-btn" disabled={busy} onClick={()=>setDecision(null)}>Cancel</button>
    </div>
   </div>}
  </section>
  <form className="panel vendor-form" onSubmit={submit}>
   <h3>Register a business and create its owner login</h3>
   <p>The owner signs in with email and the initial password you choose below. Their first login requires a password change before they can access the dashboard.</p>
   <h4>Business owner details</h4>
   <label>Owner's full name<input required maxLength={120} value={ownerName} onChange={e=>setOwnerName(e.target.value)}/></label>
   <label>Owner's email address (login email)<input required type="email" autoComplete="off" value={email} onChange={e=>setEmail(e.target.value.toLowerCase())}/></label>
   <label>Initial password (at least 8 characters)<input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <label>Owner / business contact phone<input required type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+254 7…"/></label>
   <h4>Business details</h4>
   <label>Business name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
   <div className="form-grid"><label>County<input required value={county} onChange={e=>setCounty(e.target.value)}/></label><label>Town<input required value={town} onChange={e=>setTown(e.target.value)}/></label></div>
   <label>Street / landmark<input value={address} onChange={e=>setAddress(e.target.value)}/></label>
   <label>Business description<textarea value={description} onChange={e=>setDescription(e.target.value)}/></label>
   <button type="button" className="outline-btn" onClick={()=>{if(!navigator.geolocation){setError("GPS is not available in this browser.");return;}navigator.geolocation.getCurrentPosition(p=>setCoords({latitude:p.coords.latitude,longitude:p.coords.longitude}),()=>setError("Location permission was not granted."),{enableHighAccuracy:true,timeout:10000});}}>{coords?"✓ GPS location captured":"Capture business GPS location"}</button>
   <small>Capture the location while at the business premises. GPS can be added later if unavailable.</small>
   <button className="primary-btn" disabled={busy}>{busy?"Creating owner account…":"Register business and create owner login"}</button>
  </form>
  <div className="panel"><h3>My registered businesses</h3>{items.length?items.map(b=><div className="vendor-status" key={b.id} style={{display:"grid",gap:5,padding:"14px 0",borderBottom:"1px solid #e5e7eb"}}>
   <b>{b.name}</b><span>{b.owner_name||"Owner"} · {b.owner_email||"No email"}</span><span>{b.town}, {b.county}</span><span className="status-pill">{b.verification_status} · {b.status}</span>
   <small>Commission pending: {money(b.pending_commission)} · Paid: {money(b.paid_commission)}</small><small>Registered: {new Date(b.created_at).toLocaleDateString()}</small>
  </div>):<p>No businesses registered yet.</p>}</div>
 </div>;
}
