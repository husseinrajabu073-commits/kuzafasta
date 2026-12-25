import { Suspense } from "react";
import { getAdminDb } from "@/lib/admin-auth";
import {
  cleanPostgrestToken,
  expandSearchTerms,
  isUuidLike,
  matchesAdminQuery,
} from "@/lib/admin-search";
import { AdminSearchBar } from "@/components/admin-search-bar";
import { PageSkeleton } from "@/components/skeleton";
import { OrdersTable } from "@/components/orders-table";
import { ORDER_STATUSES } from "@/lib/constants";
import { updateOrderStatusAction } from "@/app/admin/actions";
import type { Order } from "@/lib/types";

export const metadata = { title: "Oda Zote" };

type AdminOrderRow = Order & {
  profiles: { email: string | null; full_name: string | null; phone: string | null } | null;
};

export default function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Oda Zote</h1>
        <p className="mt-1 text-sm text-slate-600">
          Status husasishwa kiotomatiki. Ukichagua <b>Imeghairiwa</b>, pesa yote inarudishwa. Ukichagua <b>Sehemu</b> na kuweka &quot;zilizobaki&quot;, kiasi kilichobaki kinarudishwa.
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <AllOrders searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AllOrders({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp?.q ?? "").trim();
  const supabase = await getAdminDb();

  const { data } = await supabase
    .from("orders")
    .select("*, profiles(email, full_name, phone)")
    .order("created_at", { ascending: false })
    .limit(500);

  let orders = (data ?? []) as AdminOrderRow[];

  if (q) {
    const seen = new Set(orders.map((o) => o.id));
    const profClauses: string[] = [];
    const orderClauses: string[] = [];

    for (const term of expandSearchTerms(q)) {
      const safe = cleanPostgrestToken(term);
      if (!safe) continue;
      profClauses.push(`full_name.ilike.%${safe}%`, `phone.ilike.%${safe}%`, `email.ilike.%${safe}%`);
      if (/^\d+$/.test(safe)) {
        orderClauses.push(`id.eq.${safe}`, `provider_order_id.eq.${safe}`);
      } else if (isUuidLike(safe)) {
        orderClauses.push(`user_id.eq.${safe}`);
      } else {
        orderClauses.push(`service_name.ilike.%${safe}%`, `link.ilike.%${safe}%`);
      }
    }

    if (profClauses.length > 0) {
      const { data: matchedProfiles } = await supabase
        .from("profiles")
        .select("id")
        .or(profClauses.join(","))
        .limit(50);
      const pids = (matchedProfiles ?? []).map((p) => p.id);
      if (pids.length > 0) {
        orderClauses.push(`user_id.in.(${pids.join(",")})`);
      }
    }

    if (orderClauses.length > 0) {
      const { data: extra } = await supabase
        .from("orders")
        .select("*, profiles(email, full_name, phone)")
        .or(orderClauses.join(","))
        .order("created_at", { ascending: false })
        .limit(200);
      for (const row of (extra ?? []) as AdminOrderRow[]) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          orders.push(row);
        }
      }
    }

    orders = orders.filter((o) =>
      matchesAdminQuery(q, [
        o.id,
        o.provider_order_id,
        o.user_id,
        o.service_name,
        o.platform,
        o.link,
        o.profiles?.full_name,
        o.profiles?.phone,
        o.profiles?.email,
      ]),
    );
  }

  return (
    <div className="space-y-4">
      <AdminSearchBar
        initialQuery={q}
        resultCount={orders.length}
        placeholderSw="Tafuta oda kwa ID (#12), jina, namba ya simu, huduma au link..."
        placeholderEn="Search orders by ID (#12), name, phone, service, or link..."
      />

      <OrdersTable
        showUser
        orders={orders}
        emptyMessage={q ? `Hakuna oda inayolingana na "${q}".` : undefined}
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
    </div>
  );
}
