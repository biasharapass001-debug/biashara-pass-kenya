"use client";
import {useState} from "react";
import {authClient} from "@/lib/auth/client";
export default function StaffLogoutButton(){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function logout(){
  setBusy(true);setError("");
  try{const result=await authClient.signOut();if(result.error)throw new Error(result.error.message||"Could not sign out");window.location.assign("/");}
  catch(e){setError(e instanceof Error?e.message:"Could not sign out. Please try again.");setBusy(false);}
 }
 return <span style={{display:"inline-flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
  <button type="button" className="outline-btn" onClick={logout} disabled={busy}>{busy?"Signing out…":"Log out"}</button>
  {error&&<small role="alert" style={{color:"#b42318"}}>{error}</small>}
 </span>;
}
