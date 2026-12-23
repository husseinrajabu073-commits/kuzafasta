import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client yenye SECRET key - TUMIA KWENYE SERVER PEKEE.
 * Inapita RLS, hivyo usiitumie kwenye Client Components.
 * Inarudisha null kama SUPABASE_SECRET_KEY haijawekwa.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
