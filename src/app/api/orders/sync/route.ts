import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { syncServicePricesWithJap } from "@/lib/pricing-guard";
import { syncOpenOrders, syncPendingGatewayDeposits } from "@/lib/smm-sync";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ updatedOrders: 0, creditedDeposits: 0, updatedPrices: 0 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [ordersRes, depositsRes, pricesRes] = await Promise.all([
    syncOpenOrders({ userId: user.id, maxAgeMs: 15_000 }),
    syncPendingGatewayDeposits(user.id, 10_000),
    syncServicePricesWithJap({ maxAgeMs: 60_000 }).catch(() => ({ checked: 0, updated: 0 })),
  ]);

  return NextResponse.json({
    updatedOrders: ordersRes.updated,
    creditedDeposits: depositsRes.credited,
    updatedPrices: pricesRes.updated,
  });
}
