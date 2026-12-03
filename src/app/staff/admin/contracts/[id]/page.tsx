import {notFound,redirect} from "next/navigation";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
import AdminContractReview from "@/components/AdminContractReview";

export default async function AdminContractDocumentPage({params}:{params:Promise<{id:string}>}){
 const user=await currentUser();
 if(!user)redirect("/staff/login");
 if(!user.roles.includes("admin"))redirect("/staff/access");
 const {id}=await params;
 const result=await db.query(
  `SELECT c.id,c.contract_reference,c.title,c.contract_type,c.body,c.status,c.recipient_name,c.recipient_email,c.recipient_phone,c.created_at,c.agent_signed_at,c.agent_signature_key,c.director_signed_at,c.director_signature_key,c.company_stamp_key,c.stamp_applied_at,
   COALESCE(du.full_name,'Director, Biashara Pass Kenya') AS director_name
   FROM contracts c LEFT JOIN app_users du ON du.id=c.director_signed_by_user_id WHERE c.id=$1 LIMIT 1`,
  [id]
 );
 if(!result.rowCount)notFound();
 return <AdminContractReview contract={result.rows[0]}/>;
}