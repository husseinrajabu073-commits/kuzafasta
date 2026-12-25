import { createAdminClient } from "@/utils/supabase/admin";
import { processAffiliateCommissionForOrder } from "@/lib/affiliate";
import { getSmmOrderStatuses, isSmmConfigured, mapSmmStatus } from "@/lib/smm";
import { getPresssoPaymentStatus, isPresssoConfigured } from "@/lib/pressopay";
import {
  getHarakaPaymentStatus,
  isHarakaConfigured,
  normalizeHarakaStatus,
} from "@/lib/harakapay";

const lastSyncByScope = new Map<string, number>();

export async function syncOpenOrders(opts?: { userId?: string; maxAgeMs?: number }) {
  if (!isSmmConfigured()) return { checked: 0, updated: 0 };

  const scope = opts?.userId ? `orders:${opts.userId}` : "orders:all";
  const maxAgeMs = opts?.maxAgeMs ?? 15_000;
  const now = Date.now();
  const prev = lastSyncByScope.get(scope) ?? 0;
  if (maxAgeMs > 0 && now - prev < maxAgeMs) {
    return { checked: 0, updated: 0, throttled: true };
  }
  lastSyncByScope.set(scope, now);

  const db = createAdminClient();
  if (!db) return { checked: 0, updated: 0 };

  let query = db
    .from("orders")
    .select("id, status, provider_order_id")
    .in("status", ["pending", "in_progress"])
    .not("provider_order_id", "is", null)
    .limit(100);

  if (opts?.userId) {
    query = query.eq("user_id", opts.userId);
  }

  const { data: openOrders } = await query;
  const orders = openOrders ?? [];
  if (orders.length === 0) return { checked: 0, updated: 0 };

  let updated = 0;
  for (let i = 0; i < orders.length; i += 50) {
    const batch = orders.slice(i, i + 50);
    const ids = batch.map((o) => String(o.provider_order_id));
    try {
      const statuses = await getSmmOrderStatuses(ids);
      for (const o of batch) {
        const entry = statuses[String(o.provider_order_id)];
        if (!entry || entry.error) continue;
        const mapped = mapSmmStatus(entry.status);
        if (!mapped || mapped === o.status) continue;

        const remains = entry.remains !== undefined ? Number(entry.remains) : null;
        const { error: rpcErr } = await db.rpc("admin_update_order_status", {
          p_order_id: o.id,
          p_status: mapped,
          p_remains: Number.isFinite(remains) ? remains : null,
        });
        if (!rpcErr) {
          updated++;
          if (mapped === "completed") {
            await processAffiliateCommissionForOrder(o.id).catch(() => null);
          }
        }
      }
    } catch {
      // Ignore transient upstream errors on background sync
    }
  }

  return { checked: orders.length, updated };
}

export async function syncPendingGatewayDeposits(userId?: string, maxAgeMs = 8_000) {
  const scope = userId ? `deposits:${userId}` : "deposits:all";
  const now = Date.now();
  const stuckCutoffMs = now - 2 * 60_000;
  const recentCutoffMs = now - 15 * 60_000;
  const prev = lastSyncByScope.get(scope) ?? 0;
  if (maxAgeMs > 0 && now - prev < maxAgeMs) {
    return { checked: 0, credited: 0, stuckCutoffMs, recentCutoffMs };
  }
  lastSyncByScope.set(scope, now);

  const db = createAdminClient();
  if (!db) return { checked: 0, credited: 0, stuckCutoffMs, recentCutoffMs };

  let query = db
    .from("transactions")
    .select("reference, method, user_id, amount")
    .eq("type", "deposit")
    .eq("status", "pending")
    .in("method", ["pressopay", "harakapay"])
    .not("reference", "is", null)
    .order("created_at", { ascending: false })
    .limit(userId ? 10 : 25);

  if (userId) {
    query = query.eq("user_id", userId);
  }

  const { data: pending } = await query;

  const list = pending ?? [];
  if (list.length === 0) return { checked: 0, credited: 0, stuckCutoffMs, recentCutoffMs };

  let credited = 0;
  for (const tx of list) {
    if (!tx.reference) continue;
    try {
      let status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED" = "PENDING";
      if (tx.method === "pressopay" && isPresssoConfigured()) {
        status = (await getPresssoPaymentStatus(tx.reference)).status;
      } else if (tx.method === "harakapay" && isHarakaConfigured()) {
        status = normalizeHarakaStatus((await getHarakaPaymentStatus(tx.reference)).payment?.status);
      }

      if (status === "COMPLETED" || status === "FAILED" || status === "CANCELLED") {
        const { data: finalStatus } = await db.rpc("complete_gateway_deposit", {
          p_reference: tx.reference,
          p_status: status,
        });
        console.info("[PAYMENT] Background sync finalized:", {
          method: tx.method,
          reference: tx.reference,
          userId: tx.user_id,
          amount: tx.amount,
          remoteStatus: status,
          finalStatus,
        });
        if (finalStatus === "completed") credited++;
      }
    } catch (err) {
      console.warn("[PAYMENT] Background sync transient check failed:", {
        method: tx.method,
        reference: tx.reference,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { checked: list.length, credited, stuckCutoffMs, recentCutoffMs };
}
