import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { apiError, ok } from "@/lib/api";

export async function PATCH(request:Request){
  try{
    const profile=await getCurrentProfile();
    if(!profile)return Response.json({error:"Authentication required"},{status:401});
    const body=z.object({fullName:z.string().trim().min(2).max(120),phone:z.string().trim().max(30)}).parse(await request.json());
    const db=await createClient();
    const {data,error}=await db.from("profiles").update({full_name:body.fullName,phone:body.phone||null}).eq("id",profile.id).select("full_name,phone").single();
    if(error)throw error;
    return ok(data);
  }catch(error){return apiError(error);}
}
