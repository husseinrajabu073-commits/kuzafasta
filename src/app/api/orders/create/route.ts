import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { isValidHttpUrl, submitOrder } from "@/lib/orders";

type CreateOrderBody = {
  service_id?: unknown;
  link?: unknown;
  quantity?: unknown;
};

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase bado haijaunganishwa." },
      { status: 503 },
    );
  }

  let body: CreateOrderBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Taarifa za oda si sahihi." }, { status: 400 });
  }

  const serviceId = Number(body.service_id);
  const link = String(body.link ?? "").trim();
  const quantity = Number(body.quantity);

  if (!Number.isInteger(serviceId) || serviceId <= 0) {
    return NextResponse.json({ error: "Chagua huduma sahihi." }, { status: 400 });
  }
  if (!isValidHttpUrl(link)) {
    return NextResponse.json(
      { error: "Weka link sahihi inayoanza na https:// au http://." },
      { status: 400 },
    );
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return NextResponse.json({ error: "Weka idadi sahihi." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Hujaingia kwenye akaunti." },
      { status: 401 },
    );
  }

  const result = await submitOrder(supabase, { serviceId, link, quantity });
  if (result.error || !result.order) {
    return NextResponse.json(
      { error: result.error ?? "Imeshindikana kuweka oda." },
      { status: 400 },
    );
  }

  return NextResponse.json({
    order: result.order,
    discountPct: result.discountPct ?? 0,
    savedTzs: result.savedTzs ?? 0,
  });
}
