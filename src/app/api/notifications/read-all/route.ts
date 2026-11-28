import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/require-user";
import { apiError, ok } from "@/lib/api";

export async function POST(){
  try{
    const profile=await getCurrentProfile();
    if(!profile)return Response.json({error:"Authentication required"},{status:401});
    const db=await createClient();
    const {error}=await db.from("notifications").update({read_at:new Date().toISOString()}).eq("recipient_id",profile.id).is("read_at",null);
    if(error)throw error;
    return ok({updated:true});
  }catch(error){return apiError(error);}
}
