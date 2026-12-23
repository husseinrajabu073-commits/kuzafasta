import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import {
  getHarakaPaymentStatus,
  isHarakaConfigured,
  normalizeHarakaStatus,
} from "@/lib/harakapay";

/**
 * Webhook ya HarakaPay (idempotent).
 * Inakagua status halisi kwa HarakaPay kabla ya kuongeza salio.
 */
export async function POST(request: NextRequest) {
  const admin = createAdminClient();
  if (!admin || !isHarakaConfigured()) {
    return NextResponse.json({ error: "Server keys hazijawekwa kikamilifu." }, { status: 501 });
  }

  let payload: { order_id?: string; data?: { order_id?: string } };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const orderId = String(payload.order_id ?? payload.data?.order_id ?? "").trim();
  if (!orderId) {
    return NextResponse.json({ error: "Missing order_id" }, { status: 400 });
  }

  try {
    const remote = await getHarakaPaymentStatus(orderId);
    const status = normalizeHarakaStatus(remote.payment?.status);

    if (status === "COMPLETED" || status === "FAILED") {
      const { data: result, error: rpcError } = await admin.rpc("complete_gateway_deposit", {
        p_reference: orderId,
        p_status: status,
      });
      if (rpcError) {
        console.error("[PAYMENT] Webhook RPC error (harakapay):", { orderId, error: rpcError.message });
      } else {
        console.info("[PAYMENT] Webhook processed (harakapay):", { orderId, status, result });
      }
    }

    return NextResponse.json({ received: true, status });
  } catch (err) {
    console.error("[PAYMENT] Webhook verify failed (harakapay):", {
      orderId,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: "Verification failed" }, { status: 502 });
  }
}
