import Link from "next/link";
import { Suspense } from "react";
import { Code2, ClipboardList, KeyRound, ShoppingBag, Trash2, Wallet } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { matchesAdminQuery } from "@/lib/admin-search";
import { revokeResellerApiKeyAction } from "@/app/admin/actions";
import { listResellersWithKeys } from "@/lib/api-keys";
import { AdminSearchBar } from "@/components/admin-search-bar";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { PlatformIcon } from "@/components/platform-icon";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatNumber, formatTZS } from "@/lib/format";
import {
  evaluateResellerPricing,
  getCachedSmmServicesMap,
  getPricingConfig,
  syncServicePricesWithJap,
} from "@/lib/pricing-guard";
import type { Order, Profile, Service } from "@/lib/types";
import { ResellerSettingsForm } from "./reseller-settings-form";

export const metadata = { title: "Reseller API" };

export default function AdminResellersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Reseller API" en="Reseller API" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Fuatilia idadi ya resellers wenye API keys, salio lao, oda zao, bei za jumla na udhibiti funguo zao."
            en="Monitor active API resellers, their wallet balances, orders, wholesale rates, and API key access."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ResellersLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ResellersLoader({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp?.q ?? "").trim();
  const db = await getAdminDb();

  const [resellerKeys, , config, japMap, { data: activeServices }] = await Promise.all([
    listResellersWithKeys(),
    syncServicePricesWithJap().catch(() => null),
    getPricingConfig(true),
    getCachedSmmServicesMap(true),
    db.from("services").select("*").eq("is_active", true).order("platform").order("rate_per_1000"),
  ]);

  const resellerIds = resellerKeys.map((r) => r.userId);

  const [profilesRes, ordersRes] = resellerIds.length
    ? await Promise.all([
        db.from("profiles").select("id, full_name, email, phone, balance, created_at").in("id", resellerIds),
        db
          .from("orders")
          .select("*")
          .in("user_id", resellerIds)
          .order("created_at", { ascending: false })
          .limit(500),
      ])
    : [{ data: [] }, { data: [] }];

  const profileMap = new Map(
    ((profilesRes.data ?? []) as Pick<Profile, "id" | "full_name" | "email" | "phone" | "balance" | "created_at">[]).map(
      (p) => [p.id, p],
    ),
  );
  const resellerOrders = (ordersRes.data ?? []) as Order[];

  const orderStatsByUser = new Map<
    string,
    { count: number; completed: number; pending: number; spend: number }
  >();
  let totalOrdersCount = 0;
  let completedOrdersCount = 0;
  let totalResellerSpend = 0;

  for (const o of resellerOrders) {
    totalOrdersCount++;
    if (o.status === "completed") completedOrdersCount++;
    if (o.status !== "cancelled") {
      totalResellerSpend += Number(o.cost ?? 0);
    }

    const cur = orderStatsByUser.get(o.user_id) ?? { count: 0, completed: 0, pending: 0, spend: 0 };
    cur.count++;
    if (o.status === "completed") cur.completed++;
    if (o.status === "pending" || o.status === "in_progress") cur.pending++;
    if (o.status !== "cancelled") cur.spend += Number(o.cost ?? 0);
    orderStatsByUser.set(o.user_id, cur);
  }

  const resellers = resellerKeys
    .map((rk) => {
      const prof = profileMap.get(rk.userId);
      const st = orderStatsByUser.get(rk.userId) ?? { count: 0, completed: 0, pending: 0, spend: 0 };
      return {
        userId: rk.userId,
        fullName: prof?.full_name ?? "-",
        email: prof?.email ?? rk.email ?? "-",
        phone: prof?.phone ?? "-",
        balance: Number(prof?.balance ?? 0),
        maskedKey: rk.maskedKey,
        createdAt: rk.createdAt,
        ordersCount: st.count,
        completedCount: st.completed,
        pendingCount: st.pending,
        totalSpend: st.spend,
      };
    })
    .sort((a, b) => b.totalSpend - a.totalSpend || b.balance - a.balance);

  const totalResellerBalance = resellers.reduce((s, r) => s + r.balance, 0);
  const filteredResellers = q
    ? resellers.filter((r) =>
        matchesAdminQuery(q, [r.userId, r.fullName, r.phone, r.email, r.maskedKey]),
      )
    : resellers;
  const filteredOrders = q
    ? resellerOrders.filter((o) => {
        const prof = profileMap.get(o.user_id);
        return matchesAdminQuery(q, [
          o.id,
          o.provider_order_id,
          o.user_id,
          o.service_name,
          o.link,
          prof?.full_name,
          prof?.phone,
          prof?.email,
        ]);
      })
    : resellerOrders;
  const services = (activeServices ?? []) as Service[];

  return (
    <div className="space-y-8">
      <AdminSearchBar
        initialQuery={q}
        resultCount={filteredResellers.length}
        placeholderSw="Tafuta reseller kwa jina, namba ya simu, email au ID..."
        placeholderEn="Search reseller by name, phone number, email, or ID..."
      />

      {/* 1. Kadi za Muhtasari */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald-500/20 blur-2xl" />
          <div className="relative flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <KeyRound className="h-4 w-4" />
            <Bi sw="Idadi ya Resellers" en="Active API Resellers" />
          </div>
          <div className="relative mt-2 text-3xl font-black tracking-tight tabular-nums">
            {formatNumber(resellers.length)}
          </div>
          <div className="relative mt-1.5 text-[11px] text-slate-300">
            <Bi sw="Watumiaji wenye API Key hai (/api/v2)" en="Accounts with active /api/v2 keys" />
          </div>
        </div>

        <div className="card">
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-slate-950 text-emerald-400">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="text-2xl font-extrabold text-slate-950 tabular-nums">
            {formatTZS(totalResellerBalance)}
          </div>
          <div className="mt-0.5 text-xs font-medium text-slate-500">
            <Bi sw="Salio la Resellers Wote" en="Total Reseller Balances" />
          </div>
        </div>

        <div className="card">
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-slate-950 text-emerald-400">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div className="text-2xl font-extrabold text-slate-950 tabular-nums">
            {formatNumber(totalOrdersCount)}
          </div>
          <div className="mt-0.5 text-xs font-medium text-slate-500">
            <Bi
              sw={`Oda za Resellers (${completedOrdersCount} zimekamilika)`}
              en={`Reseller Orders (${completedOrdersCount} completed)`}
            />
          </div>
        </div>

        <div className="card">
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-slate-950 text-emerald-400">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div className="text-2xl font-extrabold text-slate-950 tabular-nums">
            {formatTZS(totalResellerSpend)}
          </div>
          <div className="mt-0.5 text-xs font-medium text-slate-500">
            <Bi
              sw={`Jumla ya Mauzo (Punguzo -${config.resellerDiscountPct}%)`}
              en={`Total Reseller Spend (-${config.resellerDiscountPct}% Rate)`}
            />
          </div>
        </div>
      </div>

      {/* 2. Mipangilio ya Punguzo & Faida ya API */}
      <ResellerSettingsForm
        discountPct={config.resellerDiscountPct}
        minProfitPct={config.resellerMinProfitPct}
      />

      {/* 3. Orodha ya Resellers */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-950">
            <Bi sw="Wauzaji Wenye API Key" en="Registered API Resellers" />
          </h2>
          <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-800">
            {formatNumber(filteredResellers.length)}
          </span>
        </div>

        {filteredResellers.length === 0 ? (
          <div className="card py-10 text-center text-sm text-slate-500">
            {q ? (
              <Bi
                sw={`Hakuna reseller anayelingana na "${q}".`}
                en={`No reseller matching "${q}".`}
              />
            ) : (
              <Bi
                sw="Bado hakuna mtumiaji aliyetengeneza Reseller API Key. Watumiaji wanaweza kutengeneza key kupitia Dashibodi → Reseller API."
                en="No users have generated a Reseller API key yet. Users can generate keys via Dashboard → Reseller API."
              />
            )}
          </div>
        ) : (
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3"><Bi sw="Reseller" en="Reseller" /></th>
                    <th className="px-4 py-3"><Bi sw="API Key" en="API Key" /></th>
                    <th className="px-4 py-3"><Bi sw="Salio (Wallet)" en="Balance" /></th>
                    <th className="px-4 py-3"><Bi sw="Oda & Mauzo" en="Orders & Spend" /></th>
                    <th className="px-4 py-3"><Bi sw="Hatua" en="Action" /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {filteredResellers.map((r) => (
                    <tr key={r.userId} className="align-middle hover:bg-white/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950">{r.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {r.phone && r.phone !== "-" ? r.phone : r.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold text-slate-800">{r.maskedKey}</div>
                        {r.createdAt && (
                          <div className="text-[11px] text-slate-500">{formatDate(r.createdAt)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold text-emerald-700">{formatTZS(r.balance)}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950">
                          {formatNumber(r.ordersCount)} <Bi sw="oda" en="orders" />
                        </div>
                        <div className="text-xs text-slate-500">{formatTZS(r.totalSpend)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href="/admin/users"
                            className="rounded-full bg-slate-200/80 px-3 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-300"
                          >
                            <Bi sw="Badili Salio" en="Adjust Balance" />
                          </Link>
                          <form action={revokeResellerApiKeyAction}>
                            <input type="hidden" name="user_id" value={r.userId} />
                            <button className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-200">
                              <Trash2 className="h-3.5 w-3.5" />
                              <Bi sw="Zima Key" en="Revoke Key" />
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 4. Oda za Hivi Karibuni za Resellers */}
      {filteredOrders.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-950">
            <Bi sw="Oda za Hivi Karibuni za Resellers" en="Recent Reseller Orders" />
          </h2>
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3"><Bi sw="Reseller" en="Reseller" /></th>
                    <th className="px-4 py-3"><Bi sw="Huduma" en="Service" /></th>
                    <th className="px-4 py-3"><Bi sw="Idadi" en="Quantity" /></th>
                    <th className="px-4 py-3"><Bi sw="Gharama" en="Cost" /></th>
                    <th className="px-4 py-3"><Bi sw="Hali" en="Status" /></th>
                    <th className="px-4 py-3"><Bi sw="Tarehe" en="Date" /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {filteredOrders.slice(0, 20).map((o) => {
                    const prof = profileMap.get(o.user_id);
                    return (
                      <tr key={o.id} className="hover:bg-white/40">
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">#{o.id}</td>
                        <td className="px-4 py-3 font-semibold text-slate-950">{prof?.full_name ?? "-"}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <PlatformIcon platform={o.platform} className="h-5 w-5 rounded" />
                            <span className="max-w-[240px] truncate text-slate-800">{o.service_name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700">{formatNumber(o.quantity)}</td>
                        <td className="px-4 py-3 font-bold text-slate-950">{formatTZS(o.cost)}</td>
                        <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDate(o.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. Jedwali la Bei za Reseller API vs Bei ya Mbele */}
      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-slate-950">
          <Code2 className="h-5 w-5 text-emerald-600" />
          <Bi
            sw={`Orodha ya Bei za Reseller API vs Bei ya Kawaida (${services.length})`}
            en={`Reseller API Rate Card vs Retail Prices (${services.length})`}
          />
        </summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5"><Bi sw="Huduma" en="Service" /></th>
                <th className="px-4 py-2.5"><Bi sw="Bei ya Mbele" en="Retail / 1K" /></th>
                <th className="px-4 py-2.5"><Bi sw="Bei ya API" en="API / 1K" /></th>
                <th className="px-4 py-2.5"><Bi sw="Punguzo" en="Discount" /></th>
                <th className="px-4 py-2.5"><Bi sw="Faida Yako (API)" en="Your API Profit" /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {services.map((s) => {
                const ev = evaluateResellerPricing(s, japMap, config);
                return (
                  <tr key={s.id} className="hover:bg-white/40">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">#{s.id}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <PlatformIcon platform={s.platform} className="h-5 w-5 rounded" />
                        <span className="font-medium text-slate-900">{s.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{formatTZS(ev.retailRateTzs)}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-950">{formatTZS(ev.resellerRateTzs)}</td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                        -{ev.effectiveDiscountPct}%
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-emerald-700">
                      {ev.profitTzs !== null && ev.profitPct !== null
                        ? `+${formatTZS(ev.profitTzs)} (${ev.profitPct.toFixed(0)}%)`
                        : "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
