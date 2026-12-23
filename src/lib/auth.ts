import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Profile } from "@/lib/types";

/** Data Access Layer: hakikisha mtumiaji ameingia na urudishe profile yake. */
export async function requireProfile(): Promise<Profile> {
  if (!isSupabaseConfigured()) redirect("/setup");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const avatarUrl = (user.user_metadata?.avatar_url as string) ?? null;

  if (!profile) {
    // Profile haijatengenezwa (schema.sql bado haijaendeshwa?)
    return {
      id: user.id,
      email: user.email ?? null,
      full_name: (user.user_metadata?.full_name as string) ?? null,
      phone: null,
      avatar_url: avatarUrl,
      role: "user",
      balance: 0,
      created_at: user.created_at,
    };
  }
  return { ...(profile as Profile), avatar_url: avatarUrl };
}
