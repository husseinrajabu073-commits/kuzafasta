import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { getPresssoPaymentStatus, isPresssoConfigured } from "@/lib/pressopay";

/**
 * Webhook ya Pressso Pay (idempotent).
 * Inakagua status halisi moja kwa moja kwa Pressso Pay kabla ya kuongeza salio.
 */
export async function POST(request: NextRequest) {
  const admin = createAdminClient();
  if (!admin || !isPresssoConfigured()) {
    return NextResponse.json(
      { error: "Server keys hazijawekwa kikamilifu." },
      { status: 501 },
    );
  }

  let payload: {
    reference?: string;
    paymentReference?: string;
    data?: { reference?: string; paymentReference?: string };
  };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const reference = String(
    payload.reference ??
      payload.paymentReference ??
      payload.data?.reference ??
      payload.data?.paymentReference ??
      "",
  ).trim();
  if (!reference) {
    return NextResponse.json({ error: "Missing reference" }, { status: 400 });
  }

  try {
    const remote = await getPresssoPaymentStatus(reference);
    if (remote.status === "COMPLETED" || remote.status === "FAILED" || remote.status === "CANCELLED") {
      const { data: result, error: rpcError } = await admin.rpc("complete_gateway_deposit", {
        p_reference: reference,
        p_status: remote.status,
      });
      if (rpcError) {
        console.error("[PAYMENT] Webhook RPC error (pressopay):", { reference, error: rpcError.message });
      } else {
        console.info("[PAYMENT] Webhook processed (pressopay):", { reference, remote: remote.status, result });
      }
    }

    return NextResponse.json({ received: true, status: remote.status });
  } catch (err) {
    console.error("[PAYMENT] Webhook verify failed (pressopay):", {
      reference,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json({ error: "Verification failed" }, { status: 502 });
  }
}
