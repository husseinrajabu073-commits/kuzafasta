import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Profile } from "@/lib/types";

/** Data Access Layer: hakikisha mtumiaji ameingia na urudishe profile yake (ina-dedupe ndani ya request moja). */
export const requireProfile = cache(async (): Promise<Profile> => {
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

  const avatarUrl =
    (user.user_metadata?.avatar_url as string) ??
    (user.user_metadata?.picture as string) ??
    null;
  const metaName =
    (user.user_metadata?.full_name as string) ??
    (user.user_metadata?.name as string) ??
    null;

  if (!profile) {
    // Profile haijatengenezwa (schema.sql bado haijaendeshwa?)
    return {
      id: user.id,
      email: user.email ?? null,
      full_name: metaName,
      phone: null,
      avatar_url: avatarUrl,
      role: "user",
      balance: 0,
      created_at: user.created_at,
    };
  }
  const typed = profile as Profile;
  return {
    ...typed,
    full_name: typed.full_name || metaName,
    avatar_url: avatarUrl,
  };
});
