import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";

export type GatewayStatus = "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";

export async function handleGatewayStatusCheck(
  request: NextRequest,
  opts: {
    method: "pressopay" | "harakapay";
    label: string;
    isConfigured: () => boolean;
    fetchRemoteStatus: (reference: string) => Promise<GatewayStatus>;
  },
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase bado haijaunganishwa." }, { status: 503 });
  }
  if (!opts.isConfigured()) {
    return NextResponse.json({ error: `${opts.label} haijasanidiwa bado.` }, { status: 503 });
  }

  const reference = request.nextUrl.searchParams.get("reference")?.trim() ?? "";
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
    .select("id, status, amount")
    .eq("user_id", user.id)
    .eq("type", "deposit")
    .eq("method", opts.method)
    .eq("reference", reference)
    .single();

  if (!tx) {
    return NextResponse.json({ error: "Muamala haupatikani." }, { status: 404 });
  }

  if (tx.status === "completed") {
    return NextResponse.json({ status: "COMPLETED", txStatus: "completed" });
  }
  if (tx.status === "rejected") {
    return NextResponse.json({ status: "FAILED", txStatus: "rejected" });
  }

  try {
    const status = await opts.fetchRemoteStatus(reference);

    if (status === "COMPLETED" || status === "FAILED" || status === "CANCELLED") {
      const admin = createAdminClient();
      if (!admin) {
        return NextResponse.json(
          {
            status,
            txStatus: tx.status,
            error: "Malipo yamepokelewa lakini SUPABASE_SECRET_KEY haijawekwa kwenye .env.local.",
          },
          { status: 500 },
        );
      }

      const { data: result, error: rpcError } = await admin.rpc("complete_gateway_deposit", {
        p_reference: reference,
        p_status: status,
      });

      if (rpcError) {
        console.error("[PAYMENT] Status check RPC error:", { method: opts.method, reference, error: rpcError.message });
        return NextResponse.json({ error: rpcError.message }, { status: 500 });
      }

      console.info("[PAYMENT] Status check finalized:", { method: opts.method, reference, status, result });
      return NextResponse.json({ status, txStatus: result, amount: tx.amount });
    }

    return NextResponse.json({ status: "PENDING", txStatus: "pending" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Imeshindikana kukagua malipo.";
    console.error("[PAYMENT] Status check failed:", { method: opts.method, reference, message });
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
