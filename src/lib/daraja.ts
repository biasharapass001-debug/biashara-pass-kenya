import crypto from "node:crypto";

function required(name:string){const value=process.env[name];if(!value)throw new Error("Daraja is not configured: missing "+name);return value;}
export function normalizeMpesaPhone(value:string){
 const digits=value.trim().replace(/\D/g,"");
 if(/^0[17]\d{8}$/.test(digits))return "254"+digits.slice(1);
 if(/^[17]\d{8}$/.test(digits))return "254"+digits;
 if(/^254[17]\d{8}$/.test(digits))return digits;
 throw new Error("Enter a valid Kenyan M-Pesa number, for example 07XXXXXXXX.");
}
export function darajaConfig(){
 const configuredMode=String(process.env.DARAJA_ENV||"sandbox").trim().toLowerCase();
 if(configuredMode!=="production"&&configuredMode!=="sandbox")throw new Error("Daraja configuration error: DARAJA_ENV must be sandbox or production.");
 const mode=configuredMode;
 const base=mode==="production"?"https://api.safaricom.co.ke":"https://sandbox.safaricom.co.ke";
 return {base,consumerKey:required("DARAJA_CONSUMER_KEY"),consumerSecret:required("DARAJA_CONSUMER_SECRET"),shortcode:required("DARAJA_SHORTCODE"),tillNumber:required("DARAJA_TILL_NUMBER"),passkey:required("DARAJA_PASSKEY"),callbackUrl:required("DARAJA_CALLBACK_URL"),mode};
}
export function darajaTimestamp(){return new Date().toISOString().replace(/[-:TZ.]/g,"").slice(0,14);}
export function darajaPassword(shortcode:string,passkey:string,timestamp:string){return Buffer.from(shortcode+passkey+timestamp).toString("base64");}
export async function parseDarajaResponse(response:Response,stage:string):Promise<Record<string,unknown>>{
 const raw=await response.text();
 if(!raw.trim())throw new Error(stage+" returned an empty response from Safaricom (HTTP "+response.status+").");
 let data:Record<string,unknown>;
 try{data=JSON.parse(raw) as Record<string,unknown>;}catch{throw new Error(stage+" returned a non-JSON response from Safaricom (HTTP "+response.status+").");}
 if(!response.ok){
  const detail=String(data.errorMessage||data.error_description||data.ResponseDescription||data.error||"").trim().slice(0,240);
  throw new Error(stage+" failed (HTTP "+response.status+")"+(detail?": "+detail:"."));
 }
 return data;
}
export async function darajaAccessToken(){
 const c=darajaConfig();
 const auth=Buffer.from(c.consumerKey+":"+c.consumerSecret).toString("base64");
 const response=await fetch(c.base+"/oauth/v1/generate?grant_type=client_credentials",{headers:{Authorization:"Basic "+auth},cache:"no-store"});
 const data=await parseDarajaResponse(response,"Daraja OAuth authentication");
 if(typeof data.access_token!=="string"||!data.access_token){
  const detail=String(data.error_description||data.error||"").trim().slice(0,240);
  throw new Error("Daraja OAuth authentication returned no access token"+(detail?": "+detail:"."));
 }
 return {token:data.access_token,config:c};
}
export function makeAccountReference(businessId:string){return "BP-"+businessId.replace(/-/g,"").slice(0,12).toUpperCase();}
export function constantTimeEqual(a:string,b:string){const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&crypto.timingSafeEqual(aa,bb);}
