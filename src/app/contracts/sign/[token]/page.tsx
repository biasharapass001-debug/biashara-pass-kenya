import PublicContractSigning from "@/components/PublicContractSigning";
export default async function ContractSigningPage({params}:{params:Promise<{token:string}>}){
 const {token}=await params;
 return <PublicContractSigning token={token}/>;
}
