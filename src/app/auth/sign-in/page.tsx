"use client";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";

export default function SignInPage(){
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{const r=await authClient.signIn.email({email,password});if(r.error)throw new Error(r.error.message||"Unable to sign in");window.location.href="/";}catch(err){setError(err instanceof Error?err.message:"Sign in failed");}finally{setBusy(false);}}
 return <main className="auth-page"><form className="auth-card" onSubmit={submit}><Link href="/" className="auth-brand">BIASHARA <b>PASS</b> KENYA</Link><span className="eyebrow green">WELCOME BACK</span><h1>Sign in</h1><p>Access your marketplace account and messages.</p><label>Email address<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<div className="auth-error">{error}</div>}<button className="primary-btn" disabled={busy}>{busy?"Signing in…":"Sign in"}</button><small>New to Biashara Pass? <Link href="/auth/sign-up">Create an account</Link></small></form></main>;
}
