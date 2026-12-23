import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { collectHarakaPayment, isHarakaConfigured } from "@/lib/harakapay";
import { isMobileMoneyTzPhone, normalizeTzPhone } from "@/lib/phone";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase bado haijaunganishwa." }, { status: 503 });
  }
  if (!isHarakaConfigured()) {
    return NextResponse.json({ error: "Njia hii ya malipo haijasanidiwa bado." }, { status: 503 });
  }

  let body: { amount?: unknown; phone?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa za malipo si sahihi." }, { status: 400 });
  }

  const amount = Math.round(Number(body.amount ?? 0));
  const phone = normalizeTzPhone(String(body.phone ?? ""));

  if (!Number.isFinite(amount) || amount < 1000) {
    return NextResponse.json({ error: "Kiasi cha chini cha kuweka salio ni TZS 1,000." }, { status: 400 });
  }
  if (!isMobileMoneyTzPhone(phone)) {
    return NextResponse.json(
      {
        error:
          "Namba hii haiungi mkono Mobile Money (tumia M-Pesa 074/075/076, Yas 065/067/071/077, Airtel 068/069/078, au HaloPesa 061/062).",
      },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Hujaingia kwenye akaunti." }, { status: 401 });
  }

  const origin = request.nextUrl.origin;
  const isPublicHttps =
    origin.startsWith("https://") && !origin.includes("localhost") && !origin.includes("127.0.0.1");

  try {
    const res = await collectHarakaPayment({
      phone,
      amount,
      description: `Kuzafasta Wallet (${user.email ?? user.id})`,
      ...(isPublicHttps ? { webhook_url: `${origin}/api/payments/harakapay/webhook` } : {}),
    });

    if (!res.order_id) {
      return NextResponse.json({ error: "Mfumo wa malipo haukurudisha namba ya muamala." }, { status: 502 });
    }

    const { error: dbError } = await supabase.rpc("request_deposit", {
      p_method: "harakapay",
      p_amount: amount,
      p_reference: res.order_id,
      p_phone: phone,
    });

    if (dbError) {
      return NextResponse.json({ error: dbError.message }, { status: 400 });
    }

    return NextResponse.json({
      reference: res.order_id,
      status: "PENDING",
      checkoutUrl: null,
      statusUrl: "/api/payments/harakapay/status",
      amount,
      phone,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Imeshindikana kuanzisha malipo.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
