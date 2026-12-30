// Deployed source for the YardFlex Publisher Ad Platform.
// The service-role key is used only server-side after administrator JWT and profile verification.
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type","Vary":"Origin"};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? serviceKey;
async function rest(path:string, init:RequestInit={}) {
 const response=await fetch(`${url}/rest/v1/${path}`,{...init,headers:{apikey:serviceKey,Authorization:`Bearer ${serviceKey}`,"Content-Type":"application/json",Prefer:"return=representation",...(init.headers??{})}});
 const body=await response.text(); if(!response.ok) throw new Error(`Database request failed (${response.status}): ${body.slice(0,400)}`); return body?JSON.parse(body):null;
}
async function requireAdmin(req:Request) {
 const bearer=req.headers.get("authorization")??""; if(!bearer.startsWith("Bearer ")) throw new Error("Sign-in required");
 const auth=await fetch(`${url}/auth/v1/user`,{headers:{apikey:anonKey,Authorization:bearer}}); if(!auth.ok) throw new Error("Invalid or expired session");
 const user=await auth.json(); const profiles=await rest(`yardflex_profiles?user_id=eq.${encodeURIComponent(user.id)}&select=role,access_status&limit=1`);
 if(!profiles?.[0]||profiles[0].role!=="admin"||profiles[0].access_status!=="approved") throw new Error("Approved YardFlex administrator access required"); return user;
}
async function audit(userId:string,action:string,type:string,id?:string,details:Record<string,unknown>={}) {
 await rest("yardflex_ad_audit_log",{method:"POST",body:JSON.stringify({actor_user_id:userId,action,resource_type:type,resource_id:id??null,details})});
}
const pick=(body:Record<string,unknown>,keys:string[])=>Object.fromEntries(keys.filter(k=>body[k]!==undefined).map(k=>[k,body[k]]));
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 const path=new URL(req.url).pathname.replace(/\/$/,"");
 if(req.method==="GET"&&path.endsWith("/health")) return json({service:"yardflex-ad-platform",status:"available",mode:"publisher-control-plane",live_ads_enabled:false,revenue_source:"verified_partner_reports_only"});
 try {
  if(req.method==="GET"&&path.endsWith("/v1/placement")) {
   const key=new URL(req.url).searchParams.get("key"); if(!key||key.length>120) return json({error:"Valid placement key required"},400);
   const rows=await rest(`yardflex_ad_placements?placement_key=eq.${encodeURIComponent(key)}&status=eq.live&select=id,placement_key,display_name,surface_type,provider_key,provider_ad_unit_id,is_personalized,child_directed,density_cap_per_session,emergency_suppressed,configuration,property:yardflex_ad_properties!inner(property_key,property_type,status)&limit=1`);
   const p=rows?.[0]; if(!p||p.property?.status!=="live") return json({available:false,reason:"placement_not_live"},404);
   return json({available:true,placement:{key:p.placement_key,label:p.display_name,surface:p.surface_type,provider:p.provider_key,provider_ad_unit_id:p.provider_ad_unit_id,personalized:p.is_personalized,child_directed:p.child_directed,density_cap_per_session:p.density_cap_per_session,emergency_suppressed:p.emergency_suppressed,configuration:p.configuration}});
  }
  if(path.includes("/v1/admin/")) {
   const user=await requireAdmin(req);
   if(req.method==="GET"&&path.endsWith("/v1/admin/overview")) {
    const [partners,properties,placements,installations,revenue]=await Promise.all([
     rest("yardflex_ad_partners?select=*&order=created_at.desc"),rest("yardflex_ad_properties?select=*&order=created_at.desc"),
     rest("yardflex_ad_placements?select=*&order=created_at.desc"),rest("yardflex_ad_project_installations?select=*&order=created_at.desc"),
     rest("yardflex_ad_revenue_daily?select=*&order=report_date.desc&limit=120")]);
    const estimated=revenue.reduce((n:number,r:any)=>n+Number(r.estimated_earnings??0),0), finalized=revenue.reduce((n:number,r:any)=>n+Number(r.finalized_earnings??0),0);
    return json({mode:"prelaunch",live_ads_enabled:false,partners,properties,placements,installations,revenue,summary:{partner_count:partners.length,connected_partners:partners.filter((p:any)=>p.status==="connected").length,property_count:properties.length,live_properties:properties.filter((p:any)=>p.status==="live").length,placement_count:placements.length,live_placements:placements.filter((p:any)=>p.status==="live").length,installation_count:installations.length,estimated_earnings:estimated,finalized_earnings:finalized}});
   }
   if(req.method==="POST") {
    const b=await req.json(); let table="",resource="",allowed:string[]=[];
    if(path.endsWith("/v1/admin/partners")){table="yardflex_ad_partners";resource="partner";allowed=["partner_key","display_name","partner_type","integration_mode","status","account_reference","publisher_id","country_codes","supported_surfaces","public_notes","secret_ref","metadata"];}
    else if(path.endsWith("/v1/admin/properties")){table="yardflex_ad_properties";resource="property";allowed=["property_key","display_name","property_type","canonical_origin","store_listing_url","app_bundle_id","country_codes","status","owner_notes"];}
    else if(path.endsWith("/v1/admin/placements")){table="yardflex_ad_placements";resource="placement";allowed=["property_id","placement_key","display_name","surface_type","provider_key","provider_ad_unit_id","status","is_personalized","child_directed","density_cap_per_session","emergency_suppressed","configuration"];}
    else if(path.endsWith("/v1/admin/installations")){table="yardflex_ad_project_installations";resource="installation";allowed=["property_id","project_key","project_name","integration_type","environment","status","version","last_verified_at","notes"];}
    else return json({error:"Unknown admin endpoint"},404);
    const payload=pick(b,allowed); const created=(await rest(table,{method:"POST",body:JSON.stringify(payload)}))?.[0];
    await audit(user.id,"create_"+resource,resource,created?.id,{keys:Object.keys(payload)}); return json({created},201);
   }
   return json({error:"Method not allowed"},405);
  }
  return json({error:"Not found"},404);
 } catch(e) { const m=e instanceof Error?e.message:"Unexpected error"; const status=m.includes("Sign-in")||m.includes("session")?401:m.includes("administrator")?403:400; return json({error:m},status); }
});
