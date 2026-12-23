import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { syncServicePricesWithJap } from "@/lib/pricing-guard";
import { isSmmConfigured } from "@/lib/smm";
import { syncOpenOrders, syncPendingGatewayDeposits } from "@/lib/smm-sync";

export async function POST() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [res, priceRes, depositRes] = await Promise.all([
    isSmmConfigured() ? syncOpenOrders({ maxAgeMs: 0 }) : Promise.resolve({ checked: 0, updated: 0 }),
    isSmmConfigured()
      ? syncServicePricesWithJap().catch(() => ({ checked: 0, updated: 0 }))
      : Promise.resolve({ checked: 0, updated: 0 }),
    syncPendingGatewayDeposits(undefined, 8_000).catch(() => ({ checked: 0, credited: 0 })),
  ]);
  return NextResponse.json({
    ...res,
    updatedPrices: priceRes.updated,
    creditedDeposits: depositRes.credited,
  });
}
