"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import ContractDocument from "@/components/ContractDocument";
import DirectorSigningModal from "@/components/DirectorSigningModal";

type Contract = {
 id:string; contract_reference:string|null; title:string; contract_type:string; body:string; status:string;
 recipient_name:string|null; recipient_email:string|null; recipient_phone:string|null; created_at:string;
 agent_signed_at:string|null; agent_signature_key:string|null; director_signed_at:string|null;
 director_signature_key:string|null; company_stamp_key:string|null; stamp_applied_at:string|null; director_name:string|null;
};
export default function AdminContractReview({contract}:{contract:Contract}){
 const router=useRouter();
 const [signing,setSigning]=useState(false);
 const canDirectorSign=Boolean(contract.agent_signed_at)&&!contract.director_signed_at;
 return <>
  {canDirectorSign&&<div style={{maxWidth:900,margin:"0 auto 16px",padding:"16px 18px",background:"#eff8f1",border:"1px solid #b8d9c1",borderRadius:12,display:"flex",gap:14,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}>
   <div><b style={{display:"block",color:"#174a37"}}>Recipient signature received</b><span style={{fontSize:13,color:"#475569"}}>Review the signed agreement, then add the Director signature and official company stamp.</span></div>
   <button type="button" className="primary-btn" onClick={()=>setSigning(true)}>Director sign &amp; apply stamp</button>
  </div>}
  {contract.director_signed_at&&<div style={{maxWidth:900,margin:"0 auto 16px",padding:"12px 16px",background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:10,color:"#166534",fontWeight:700}}>Director signature saved · Company stamp applied</div>}
  <ContractDocument contract={contract}/>
  {signing&&<DirectorSigningModal contract={contract} onClose={()=>setSigning(false)} onSigned={()=>{setSigning(false);router.refresh();}}/>}
 </>;
}
