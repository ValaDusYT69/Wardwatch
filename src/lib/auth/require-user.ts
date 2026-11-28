import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/user";
export async function getCurrentProfile(): Promise<Profile | null> { const supabase = await createClient(); const { data:{user} } = await supabase.auth.getUser(); if (!user) return null; const {data} = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(); return data as Profile | null; }
export async function requireUser() { const profile = await getCurrentProfile(); if (!profile) redirect("/login"); return profile; }
