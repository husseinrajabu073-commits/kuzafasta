import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { applyReferralForNewUser, ensureUserReferralCode } from "@/lib/affiliate";

// Supabase inarudisha mtumiaji hapa baada ya kuingia kwa Google au kuthibitisha email
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const nextParam = searchParams.get("next") ?? "/dashboard";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/dashboard";

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  const baseUrl = !isLocal && forwardedHost ? `https://${forwardedHost}` : origin;

  if (oauthError) {
    return NextResponse.redirect(`${baseUrl}/login?error=google_cancelled`);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      // Hakikisha jina na barua pepe ya Google vimehifadhiwa kwenye profiles ikiwa bado havipo
      const user = data.user;
      const metaName =
        (user.user_metadata?.full_name as string | undefined) ??
        (user.user_metadata?.name as string | undefined) ??
        user.email?.split("@")[0] ??
        null;

      const admin = createAdminClient();
      if (admin) {
        const { data: existing } = await admin
          .from("profiles")
          .select("id, full_name, email")
          .eq("id", user.id)
          .maybeSingle();

        if (!existing) {
          await admin.from("profiles").insert({
            id: user.id,
            email: user.email ?? null,
            full_name: metaName,
          });
        } else if (!existing.full_name && metaName) {
          await admin
            .from("profiles")
            .update({ full_name: metaName, email: existing.email || user.email || null })
            .eq("id", user.id);
        }

        await Promise.all([
          ensureUserReferralCode(user.id, metaName).catch(() => null),
          applyReferralForNewUser(user.id).catch(() => null),
        ]);
      }

      return NextResponse.redirect(`${baseUrl}${next}`);
    }
  }

  return NextResponse.redirect(`${baseUrl}/login?error=google_failed`);
}
