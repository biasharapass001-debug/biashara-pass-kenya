import MarketplaceHome from "@/components/MarketplaceHome";
import {db} from "@/lib/db";

export const revalidate = 60;

export default async function HomePage(){
 let initialProducts: Array<{id:string;businessId:string;name:string;category:string;price:number;oldPrice:number|null;shop:string;town:string;verified:boolean;stock:string;image?:string;distance_km:number|null}> = [];
 try{
  const result=await db.query(`SELECT p.id,p.title,p.price_kes,p.old_price_kes,p.stock_quantity,p.availability_status,
    b.id AS business_id,b.name AS business_name,b.county,b.town,b.verification_status,
    c.name AS category,
    (SELECT pi.image_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url
   FROM products p
   JOIN businesses b ON b.id=p.business_id
   LEFT JOIN categories c ON c.id=p.category_id
   WHERE p.status='active' AND b.status='active'
   ORDER BY p.created_at DESC
   LIMIT 24`);
  initialProducts=result.rows.map((p:any)=>({id:p.id,businessId:p.business_id,name:p.title,category:p.category||"Other",price:Number(p.price_kes),oldPrice:p.old_price_kes===null?null:Number(p.old_price_kes),shop:p.business_name,town:p.town||p.county||"Kenya",verified:p.verification_status==="verified",stock:p.availability_status==="coming_soon"?"Coming soon":p.availability_status==="out_of_stock"?"Out of stock":"In stock",image:p.image_url||undefined,distance_km:null}));
 }catch(error){console.error("Homepage product preload failed",error);}
 return <MarketplaceHome initialProducts={initialProducts}/>;
}
