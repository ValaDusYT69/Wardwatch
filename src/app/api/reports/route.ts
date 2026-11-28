import { createClient } from "@/lib/supabase/server";
import { apiError, ok } from "@/lib/api";
import { createReportSchema } from "@/lib/validations/report";
import { getCurrentProfile } from "@/lib/auth/require-user";
export async function GET(){ try { const profile=await getCurrentProfile(); if(!profile) return Response.json({error:"Authentication required"},{status:401}); const db=await createClient(); let query=db.from("reports").select("*").order("created_at",{ascending:false}); if(profile.role==="CITIZEN") query=query.eq("citizen_id",profile.id); const {data,error}=await query; if(error) throw error; return ok(data); }catch(error){return apiError(error);} }
export async function POST(request:Request){
  try {
    const profile=await getCurrentProfile();
    if(!profile) return Response.json({error:"Authentication required"},{status:401});
    if(profile.role!=="CITIZEN") return Response.json({error:"Only citizens can submit reports"},{status:403});
    const input=createReportSchema.parse(await request.json());
    const db=await createClient();

    const { data: existing } = await db
      .from("reports")
      .select("id")
      .eq("citizen_id", profile.id)
      .eq("title", input.title)
      .eq("category_id", input.categoryId)
      .eq("ward_id", input.wardId)
      .eq("address", input.address)
      .eq("latitude", input.latitude)
      .eq("longitude", input.longitude)
      .gte("created_at", new Date(Date.now() - 30_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if(existing) {
      const {data: report,error}=await db.from("reports").select("*").eq("id",existing.id).single();
      if(error) throw error;
      return ok(report,200);
    }

    const {data,error}=await db.from("reports").insert({
      title:input.title,
      description:input.description,
      category_id:input.categoryId,
      ward_id:input.wardId,
      latitude:input.latitude,
      longitude:input.longitude,
      address:input.address,
      priority:input.severity,
      citizen_id:profile.id,
      status:"SUBMITTED",
    }).select().single();
    if(error) throw error;
    return ok(data,201);
  }catch(error){return apiError(error);}
}
