import { NextResponse, type NextRequest } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { syncServicePricesWithJap } from "@/lib/pricing-guard";
import { syncOpenOrders, syncPendingGatewayDeposits } from "@/lib/smm-sync";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  const authorizedByCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
  const authorizedByAdmin = await isAdminAuthenticated();

  if (!authorizedByCron && !authorizedByAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [deposits, orders, prices] = await Promise.all([
    syncPendingGatewayDeposits(undefined, 0),
    syncOpenOrders({ maxAgeMs: 0 }),
    syncServicePricesWithJap({ maxAgeMs: 0 }),
  ]);

  return NextResponse.json({ ok: true, deposits, orders, prices });
}
