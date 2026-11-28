"use client";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function SignUpPage(){
 const [name,setName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await authClient.signUp.email({name,email,password});if(r.error)throw new Error(r.error.message||"Unable to create account");window.location.href="/";}catch(err){setError(err instanceof Error?err.message:"Sign up failed");}finally{setBusy(false);}}
 return <main className="auth-page"><form className="auth-card" onSubmit={submit}><Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link><span className="eyebrow green">JOIN THE MARKETPLACE</span><h1>Create your account</h1><p>Start discovering shops and connecting with local businesses.</p><label>Full name<input required autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Email address<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" minLength={8} required autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<div className="auth-error">{error}</div>}<button className="primary-btn" disabled={busy}>{busy?"Creating account…":"Create account"}</button><small>Already registered? <Link href="/auth/sign-in">Sign in</Link></small></form></main>;
}
