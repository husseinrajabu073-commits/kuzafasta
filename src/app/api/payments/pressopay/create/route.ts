import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { collectHarakaPayment, isHarakaConfigured } from "@/lib/harakapay";
import { createPresssoCheckout, isPresssoConfigured } from "@/lib/pressopay";
import { isMobileMoneyTzPhone, MOBILE_MONEY_ERROR, normalizeTzPhone } from "@/lib/phone";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase bado haijaunganishwa." }, { status: 503 });
  }
  if (!isPresssoConfigured() && !isHarakaConfigured()) {
    return NextResponse.json({ error: "Njia hii ya malipo haijasanidiwa bado." }, { status: 503 });
  }

  let body: { amount?: unknown; phone?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa za malipo si sahihi." }, { status: 400 });
  }

  const amount = Math.round(Number(body.amount ?? 0));
  const buyerPhone = normalizeTzPhone(String(body.phone ?? ""));

  if (!Number.isFinite(amount) || amount < 1000) {
    return NextResponse.json(
      { error: "Kiasi cha chini cha kuweka salio ni TZS 1,000." },
      { status: 400 },
    );
  }
  if (!isMobileMoneyTzPhone(buyerPhone)) {
    return NextResponse.json({ error: MOBILE_MONEY_ERROR }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Hujaingia kwenye akaunti." }, { status: 401 });
  }

  // Zuia kutuma USSD mbili mfululizo ndani ya sekunde 20 kwa kiasi na namba ileile
  const dedupeCutoff = new Date(Date.now() - 20_000).toISOString();
  const { data: existingPending } = await supabase
    .from("transactions")
    .select("reference, method")
    .eq("user_id", user.id)
    .eq("type", "deposit")
    .eq("status", "pending")
    .in("method", ["pressopay", "harakapay"])
    .eq("amount", amount)
    .eq("phone", buyerPhone)
    .gte("created_at", dedupeCutoff)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingPending?.reference) {
    return NextResponse.json({
      reference: existingPending.reference,
      status: "PENDING",
      checkoutUrl: null,
      statusUrl:
        existingPending.method === "harakapay"
          ? "/api/payments/harakapay/status"
          : "/api/payments/pressopay/status",
      amount,
      phone: buyerPhone,
    });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", user.id)
    .single();

  const buyerName =
    (profile?.full_name && profile.full_name.trim()) ||
    (user.user_metadata?.full_name as string) ||
    "Mteja wa Kuzafasta";
  const buyerEmail = profile?.email || user.email || "mteja@kuzafasta.tz";
  const merchantReference = `KF-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;

  const origin = request.nextUrl.origin;
  const isPublicHttps =
    origin.startsWith("https://") && !origin.includes("localhost") && !origin.includes("127.0.0.1");

  let method: "pressopay" | "harakapay" = "pressopay";
  let reference = "";
  let checkoutUrl: string | null = null;
  let statusUrl = "/api/payments/pressopay/status";
  let status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED" = "PENDING";
  let primaryError: string | null = null;

  // 1. Jaribu PressoPay kwanza (pamoja na retry ya Idempotency-Key ndani ya pressopayFetch)
  if (isPresssoConfigured()) {
    try {
      const checkout = await createPresssoCheckout({
        merchantReference,
        amountMinor: amount,
        buyerName,
        buyerEmail,
        buyerPhone,
        description: `Kuzafasta Wallet - ${merchantReference}`,
        idempotencyKey: merchantReference,
        ...(isPublicHttps ? { callbackUrl: `${origin}/api/payments/webhook` } : {}),
      });
      reference = checkout.reference;
      checkoutUrl = checkout.checkoutUrl ?? null;
      status = checkout.status;
      console.info("[PAYMENT] Checkout created (pressopay):", {
        userId: user.id,
        reference,
        merchantReference,
        amount,
      });
    } catch (err) {
      primaryError = err instanceof Error ? err.message : "PressoPay error";
      console.warn("[PAYMENT] PressoPay failed, checking fallback:", {
        userId: user.id,
        merchantReference,
        error: primaryError,
      });
    }
  }

  // 2. Automatic Gateway Fallback: PressoPay ikigoma, jaribu HarakaPay kimyakimya
  if (!reference && isHarakaConfigured()) {
    try {
      const res = await collectHarakaPayment({
        phone: buyerPhone,
        amount,
        description: `Kuzafasta Wallet - ${merchantReference}`,
        ...(isPublicHttps ? { webhook_url: `${origin}/api/payments/harakapay/webhook` } : {}),
      });
      if (res.order_id) {
        method = "harakapay";
        reference = res.order_id;
        checkoutUrl = null;
        status = "PENDING";
        statusUrl = "/api/payments/harakapay/status";
        console.info("[PAYMENT] Fallback checkout created (harakapay):", {
          userId: user.id,
          reference,
          amount,
        });
      }
    } catch (fallbackErr) {
      console.error("[PAYMENT] Fallback HarakaPay failed too:", {
        userId: user.id,
        primaryError,
        fallbackError: fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr),
      });
    }
  }

  if (!reference) {
    return NextResponse.json(
      {
        error:
          primaryError ||
          "Imeshindikana kuanzisha malipo kwa sasa. Tafadhali jaribu tena baada ya sekunde chache.",
      },
      { status: 502 },
    );
  }

  // 3. Hifadhi muamala kwenye Supabase (pamoja na fallback ya admin client ili isipotee)
  const { error: dbError } = await supabase.rpc("request_deposit", {
    p_method: method,
    p_amount: amount,
    p_reference: reference,
    p_phone: buyerPhone,
  });

  if (dbError) {
    console.warn("[PAYMENT] request_deposit RPC failed, using admin fallback insert:", {
      reference,
      method,
      error: dbError.message,
    });
    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ error: dbError.message }, { status: 400 });
    }
    const { error: insertErr } = await admin.from("transactions").insert({
      user_id: user.id,
      type: "deposit",
      amount,
      method,
      reference,
      phone: buyerPhone,
      status: "pending",
      note: "Inasubiri malipo ya USSD",
    });
    if (insertErr && !insertErr.message.toLowerCase().includes("duplicate")) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }
  }

  return NextResponse.json({
    reference,
    merchantReference,
    status,
    checkoutUrl,
    statusUrl,
    amount,
    phone: buyerPhone,
  });
}
