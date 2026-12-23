import { Suspense } from "react";
import { getAdminDb } from "@/lib/admin-auth";
import { PageSkeleton } from "@/components/skeleton";
import { OrdersTable } from "@/components/orders-table";
import { ORDER_STATUSES } from "@/lib/constants";
import { updateOrderStatusAction } from "@/app/admin/actions";
import { SyncOrdersButton } from "./sync-orders-button";
import type { Order } from "@/lib/types";

export const metadata = { title: "Oda Zote" };

export default function AdminOrdersPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-950">Oda Zote</h1>
          <p className="mt-1 text-sm text-slate-600">
            Badilisha status ya oda. Ukichagua <b>Imeghairiwa</b>, pesa yote inarudishwa. Ukichagua <b>Sehemu</b> na kuweka &quot;zilizobaki&quot;, kiasi kilichobaki kinarudishwa.
          </p>
        </div>
        <SyncOrdersButton />
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <AllOrders />
      </Suspense>
    </div>
  );
}

async function AllOrders() {
  const supabase = await getAdminDb();
  const { data } = await supabase
    .from("orders")
    .select("*, profiles(email)")
    .order("created_at", { ascending: false })
    .limit(300);

  return (
    <OrdersTable
      showUser
      orders={(data ?? []) as (Order & { profiles: { email: string | null } | null })[]}
      actions={(o) => (
        <form action={updateOrderStatusAction} className="flex min-w-[220px] flex-wrap items-center gap-1.5">
          <input type="hidden" name="id" value={o.id} />
          <select name="status" defaultValue={o.status} className="input !w-auto !px-2.5 !py-1.5 !text-xs">
            {Object.entries(ORDER_STATUSES).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <input name="remains" type="number" min={0} placeholder="Zilizobaki" className="input !w-24 !px-2.5 !py-1.5 !text-xs" />
          <button className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">Hifadhi</button>
        </form>
      )}
    />
  );
}
