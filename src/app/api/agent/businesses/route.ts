import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
import {currentUser} from "@/lib/session";
export async function POST(request:NextRequest){
 const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});
 if(!user.roles.includes("agent"))return NextResponse.json({error:"Approved agent access required."},{status:403});
 const agent=await db.query("SELECT id FROM agents WHERE user_id=$1 AND status='approved'",[user.id]);
 if(!agent.rowCount)return NextResponse.json({error:"Your agent account is not approved."},{status:403});
 const body=await request.json();const name=String(body.name||"").trim(),county=String(body.county||"").trim(),town=String(body.town||"").trim(),phone=String(body.phone||"").trim();
 if(name.length<2||!county||!town||phone.length<7)return NextResponse.json({error:"Business name, county, town and phone are required."},{status:400});
 const lat=body.latitude==null?null:Number(body.latitude),lng=body.longitude==null?null:Number(body.longitude);
 if((lat===null)!==(lng===null)||(lat!==null&&lng!==null&&(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)))return NextResponse.json({error:"Invalid GPS coordinates."},{status:400});
 const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,50)+"-"+Math.random().toString(36).slice(2,7);
 const result=await db.query(`INSERT INTO businesses(owner_user_id,name,slug,description,phone,whatsapp_phone,county,town,address,verification_status,status,registered_by_agent_id,location)
 VALUES(NULL,$1,$2,$3,$4,$4,$5,$6,$7,'pending','pending',$8,CASE WHEN $9::double precision IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($10,$9),4326)::geography END) RETURNING id,name,county,town,verification_status,created_at`,
 [name,slug,String(body.description||""),phone,county,town,String(body.address||""),agent.rows[0].id,lat,lng]);
 await db.query("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata) VALUES($1,'agent.business_registered','business',$2,$3)",[user.id,result.rows[0].id,JSON.stringify({agent_id:agent.rows[0].id})]);
 return NextResponse.json({business:result.rows[0]},{status:201});
}
export async function GET(){const user=await currentUser();if(!user)return NextResponse.json({error:"Sign in required"},{status:401});if(!user.roles.includes("agent"))return NextResponse.json({error:"Agent access required"},{status:403});
 const r=await db.query(`SELECT b.id,b.name,b.county,b.town,b.verification_status,b.created_at FROM businesses b JOIN agents a ON a.id=b.registered_by_agent_id WHERE a.user_id=$1 ORDER BY b.created_at DESC`,[user.id]);return NextResponse.json({businesses:r.rows});}
