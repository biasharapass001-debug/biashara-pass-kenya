"use client";
import {useState} from "react";
import {authClient} from "@/lib/auth/client";
export default function ChangeInitialPassword({email}:{email:string}){
 const [currentPassword,setCurrentPassword]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setError("");if(password.length<8){setError("Choose a password with at least 8 characters.");return;}if(password!==confirm){setError("The new passwords do not match.");return;}setBusy(true);
  try{
   const changed=await authClient.changePassword({currentPassword,newPassword:password});
   if(changed.error)throw new Error(changed.error.message||"Could not change your password.");
   const response=await fetch("/api/account/complete-password-change",{method:"POST"});
   const result=await response.json();if(!response.ok)throw new Error(result.error||"Password changed, but account setup could not be completed. Sign in again or contact support.");
   window.location.assign("/business/dashboard");
  }catch(e){setError(e instanceof Error?e.message:"Password change failed.");}finally{setBusy(false);}
 }
 return <form className="auth-card" onSubmit={submit}>
  <span className="eyebrow green">FIRST LOGIN SECURITY</span><h1>Create your password</h1>
  <p>Welcome to Biashara Pass. For security, change the initial password provided by your field agent before continuing.</p>
  <label>Account email<input value={email} readOnly /></label>
  <label>Initial password<input type="password" required autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label>
  <label>Your new password<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
  <label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
  {error&&<div className="auth-error" role="alert">{error}</div>}
  <button className="primary-btn" disabled={busy}>{busy?"Updating password…":"Save new password and continue"}</button>
 </form>;
}
