"use client";
export default function GuestChatButton({businessId,productId,productName,businessName,label="Chat with seller",className="outline-btn"}:{businessId:string;productId?:string;productName?:string;businessName?:string;label?:string;className?:string}){
 const openChat=(e:React.MouseEvent<HTMLButtonElement>)=>{
  e.stopPropagation();
  const params=new URLSearchParams({business_id:businessId});
  if(productId)params.set("product_id",productId);
  if(productName)params.set("product_name",productName);
  if(businessName)params.set("business_name",businessName);
  window.location.assign("/messages/guest?"+params.toString());
 };
 return <button type="button" className={className} onClick={openChat}>{label}</button>;
}
