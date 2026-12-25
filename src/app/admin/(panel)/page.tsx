import Link from "next/link";
import { Suspense } from "react";
import { Users, ClipboardList, TrendingUp, CreditCard, Wallet, ShieldAlert, AlertTriangle, DollarSign, Coins } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { Bi } from "@/components/bi";
import { getSmmBalance, isSmmConfigured } from "@/lib/smm";
import { syncPendingGatewayDeposits } from "@/lib/smm-sync";
import {
  evaluateServiceProfit,
  getCachedSmmServicesMap,
  getPricingConfig,
  syncServicePricesWithJap,
} from "@/lib/pricing-guard";
import { PageSkeleton } from "@/components/skeleton";
import { formatNumber, formatTZS } from "@/lib/format";
import type { Service } from "@/lib/types";

export const metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Muhtasari wa Admin</h1>
        <p className="mt-1 text-sm text-slate-600">Takwimu za jumla za Kuzafasta.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <Stats />
      </Suspense>
    </div>
  );
}

function getDarMonthStartIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Dar_es_Salaam",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  return new Date(`${parts}-01T00:00:00+03:00`).toISOString();
}

async function Stats() {
  const supabase = await getAdminDb();
  const [, depositSync] = await Promise.all([
    syncServicePricesWithJap().catch(() => null),
    syncPendingGatewayDeposits(undefined, 15_000).catch(() => ({
      checked: 0,
      credited: 0,
      stuckCutoffMs: 0,
    })),
  ]);
  const twoMinsAgoIso = new Date(depositSync.stuckCutoffMs).toISOString();
  const monthStartIso = getDarMonthStartIso();
  const [
    users,
    orders,
    pendingOrders,
    pendingDeposits,
    stuckDeposits,
    revenue,
    balances,
    smmBal,
    allServices,
    monthOrdersRes,
    pricingCfg,
    japMap,
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }).in("status", ["pending", "in_progress"]),
    supabase.from("transactions").select("id", { count: "exact", head: true }).eq("type", "deposit").eq("status", "pending"),
    supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("type", "deposit")
      .eq("status", "pending")
      .in("method", ["pressopay", "harakapay"])
      .lte("created_at", twoMinsAgoIso),
    supabase.from("transactions").select("amount").eq("type", "deposit").eq("status", "completed"),
    supabase.from("profiles").select("balance"),
    isSmmConfigured() ? getSmmBalance().catch(() => null) : Promise.resolve(null),
    supabase.from("services").select("id, rate_per_1000, provider_service_id, is_active"),
    supabase
      .from("orders")
      .select("service_id, quantity, remains, cost, status")
      .gte("created_at", monthStartIso)
      .neq("status", "cancelled")
      .limit(5000),
    getPricingConfig(),
    getCachedSmmServicesMap(),
  ]);

  const serviceList = (allServices.data ?? []) as Pick<
    Service,
    "id" | "rate_per_1000" | "provider_service_id" | "is_active"
  >[];
  const serviceProviderMap = new Map<number, string | null>(
    serviceList.map((s) => [Number(s.id), s.provider_service_id]),
  );

  let lossCount = 0;
  let lowCount = 0;
  for (const s of serviceList.filter((x) => x.is_active)) {
    const ev = evaluateServiceProfit(s, japMap, pricingCfg);
    if (ev.status === "loss") lossCount++;
    else if (ev.status === "low") lowCount++;
  }

  let monthGrossTzs = 0;
  let monthJapCostTzs = 0;
  for (const o of monthOrdersRes.data ?? []) {
    const qty = Number(o.quantity ?? 0);
    if (qty <= 0) continue;
    const remains = o.remains !== null && o.remains !== undefined ? Number(o.remains) : 0;
    const deliveredQty =
      o.status === "partial" && remains > 0 ? Math.max(0, qty - Math.min(remains, qty)) : qty;
    if (deliveredQty <= 0) continue;

    const ratio = deliveredQty / qty;
    monthGrossTzs += Number(o.cost ?? 0) * ratio;

    const pid = o.service_id ? serviceProviderMap.get(Number(o.service_id)) : null;
    const japItem = pid ? japMap.get(pid) : undefined;
    const japUsdRate = japItem ? Number(japItem.rate) : 0;
    if (japUsdRate > 0) {
      monthJapCostTzs += ((japUsdRate * pricingCfg.usdToTzs) * deliveredQty) / 1000;
    }
  }
  const monthProfitTzs = monthGrossTzs - monthJapCostTzs;

  const totalDeposits = (revenue.data ?? []).reduce((s, r) => s + Number(r.amount), 0);
  const totalBalances = (balances.data ?? []).reduce((s, r) => s + Number(r.balance), 0);
  const japUsd = smmBal?.balance !== undefined ? Number(smmBal.balance) : null;
  const japTzsText =
    japUsd !== null ? formatTZS(Math.round(japUsd * pricingCfg.usdToTzs)) : "Haijaunganishwa";
  const japUsdSubText =
    japUsd !== null
      ? `$${japUsd.toFixed(2)} USD · 1 USD = ${formatTZS(pricingCfg.usdToTzs)}`
      : "Weka SMM_PROVIDER_API_KEY";

  const cards = [
    { icon: Users, label: "Watumiaji", value: formatNumber(users.count), href: "/admin/users" },
    { icon: ClipboardList, label: "Jumla ya Oda", value: formatNumber(orders.count), href: "/admin/orders" },
    { icon: ClipboardList, label: "Oda Zinazosubiri", value: formatNumber(pendingOrders.count), href: "/admin/orders" },
    { icon: CreditCard, label: "Malipo Yanayosubiri", value: formatNumber(pendingDeposits.count), href: "/admin/payments" },
    { icon: TrendingUp, label: "Jumla ya Amana", value: formatTZS(totalDeposits), href: "/admin/payments" },
    { icon: Wallet, label: "Salio la Watumiaji Wote", value: formatTZS(totalBalances), href: "/admin/users" },
  ];

  const stuckCount = Number(stuckDeposits.count ?? 0);

  return (
    <div className="space-y-4">
      {stuckCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-950">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              <strong>Arifa ya Malipo:</strong> Kuna miamala <strong>{stuckCount}</strong> ya gateway imekwama{" "}
              <i>pending</i> zaidi ya dakika 2.
            </span>
          </div>
          <Link
            href="/admin/payments"
            className="rounded-full bg-slate-950 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            Kagua Malipo →
          </Link>
        </div>
      )}

      {(lossCount > 0 || lowCount > 0) && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${
            lossCount > 0 ? "border-rose-300 bg-rose-50 text-rose-950" : "border-amber-300 bg-amber-50 text-amber-950"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>
              <strong>Tahadhari ya Faida (1 USD = {formatTZS(pricingCfg.usdToTzs)}):</strong>{" "}
              {lossCount > 0 ? `${lossCount} huduma zinaleta hasara` : ""}
              {lossCount > 0 && lowCount > 0 ? " na " : ""}
              {lowCount > 0 ? `${lowCount} zina faida chini ya ${pricingCfg.minProfitPct}%` : ""}.
            </span>
          </div>
          <Link
            href="/admin/services"
            className="rounded-full bg-slate-950 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            Kagua & Rekebisha →
          </Link>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {/* 1. Faida ya Mwezi Huu (baada ya kutoa kiasi cha provider) */}
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald-500/20 blur-2xl" />
          <div className="relative flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <TrendingUp className="h-4 w-4" />
            <Bi sw="Faida ya Mwezi Huu" en="Monthly Net Profit" />
          </div>
          <div className="relative mt-2 text-2xl font-black tracking-tight text-white tabular-nums sm:text-3xl">
            {formatTZS(Math.round(monthProfitTzs))}
          </div>
          <div className="relative mt-1.5 text-[11px] text-slate-300">
            <Bi
              sw={`Faida halisi baada ya kukata JAP (${formatTZS(Math.round(monthJapCostTzs))})`}
              en={`Net profit after JAP cost (${formatTZS(Math.round(monthJapCostTzs))})`}
            />
          </div>
        </div>

        {/* 2. Salio la JAP kwa TSh */}
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald-500/15 blur-2xl" />
          <div className="relative flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <DollarSign className="h-4 w-4" />
              <Bi sw="Salio la JAP (TSh)" en="JAP Balance (TSh)" />
            </div>
            <Link
              href="/admin/services"
              className="rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Bi sw="Huduma →" en="Services →" />
            </Link>
          </div>
          <div className="relative mt-2 text-2xl font-black tracking-tight text-white tabular-nums sm:text-3xl">
            {japTzsText}
          </div>
          <div className="relative mt-1.5 text-[11px] text-slate-300">{japUsdSubText}</div>
        </div>

        {/* 3. Salio la Mwezi (Faida + Kiasi cha JAP) */}
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald-500/15 blur-2xl" />
          <div className="relative flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <Coins className="h-4 w-4" />
            <Bi sw="Salio la Mwezi (Jumla)" en="Monthly Total Revenue" />
          </div>
          <div className="relative mt-2 text-2xl font-black tracking-tight text-white tabular-nums sm:text-3xl">
            {formatTZS(Math.round(monthGrossTzs))}
          </div>
          <div className="relative mt-1.5 text-[11px] text-slate-300">
            <Bi
              sw={`Jumla: Faida (${formatTZS(Math.round(monthProfitTzs))}) + JAP (${formatTZS(Math.round(monthJapCostTzs))})`}
              en={`Gross: Profit (${formatTZS(Math.round(monthProfitTzs))}) + JAP (${formatTZS(Math.round(monthJapCostTzs))})`}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="card transition hover:-translate-y-0.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <c.icon className="h-5 w-5" />
            </span>
            <div className="mt-3 text-xl font-extrabold text-slate-950 sm:text-2xl">{c.value}</div>
            <div className="text-xs font-medium text-slate-500">{c.label}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
