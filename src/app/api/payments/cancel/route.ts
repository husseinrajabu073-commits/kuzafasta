import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase bado haijaunganishwa." }, { status: 503 });
  }

  let body: { reference?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ombi si sahihi." }, { status: 400 });
  }

  const reference = String(body.reference ?? "").trim();
  if (!reference) {
    return NextResponse.json({ error: "Reference inahitajika." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Hujaingia kwenye akaunti." }, { status: 401 });
  }

  const { data: tx } = await supabase
    .from("transactions")
    .select("id, status")
    .eq("user_id", user.id)
    .eq("type", "deposit")
    .eq("reference", reference)
    .maybeSingle();

  if (!tx) {
    return NextResponse.json({ ok: true });
  }

  if (tx.status === "pending") {
    const admin = createAdminClient();
    if (admin) {
      await admin.rpc("complete_gateway_deposit", {
        p_reference: reference,
        p_status: "CANCELLED",
      });
      console.info("[PAYMENT] Pending deposit cancelled by user:", {
        userId: user.id,
        reference,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
