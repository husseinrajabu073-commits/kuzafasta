import Link from "next/link";
import { Suspense } from "react";
import {
  Activity,
  AlertTriangle,
  ClipboardList,
  Code2,
  Coins,
  CreditCard,
  DollarSign,
  Gift,
  ShieldAlert,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { listResellersWithKeys } from "@/lib/api-keys";
import { PLATFORMS } from "@/lib/constants";
import { isHarakaConfigured } from "@/lib/harakapay";
import { isPresssoConfigured } from "@/lib/pressopay";
import { getSmmBalance, isSmmConfigured } from "@/lib/smm";
import { syncPendingGatewayDeposits } from "@/lib/smm-sync";
import {
  evaluateServiceProfit,
  getCachedSmmServicesMap,
  getPricingConfig,
  syncServicePricesWithJap,
} from "@/lib/pricing-guard";
import { Bi } from "@/components/bi";
import { PlatformIcon } from "@/components/platform-icon";
import { PageSkeleton } from "@/components/skeleton";
import { StatusBadge, TxStatusBadge } from "@/components/status-badge";
import { formatDate, formatNumber, formatTZS } from "@/lib/format";
import type { Service } from "@/lib/types";
import {
  AdminOverviewCharts,
  type DailyStat,
  type OrderHealthCounts,
  type PlatformStat,
} from "./overview-charts";

function pickProfile(raw: unknown): { full_name: string | null; email: string | null } | null {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  return {
    full_name: typeof r.full_name === "string" ? r.full_name : null,
    email: typeof r.email === "string" ? r.email : null,
  };
}

export const metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Muhtasari wa Admin</h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Takwimu za jumla, grafu ya utendaji na hali ya mfumo wa Kuzafasta."
            en="Overview metrics, performance charts, and live system health for Kuzafasta."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <Stats />
      </Suspense>
    </div>
  );
}

const darDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Dar_es_Salaam",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const darLabelFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Dar_es_Salaam",
  day: "numeric",
  month: "short",
});

function getDarMonthStartIso(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Dar_es_Salaam",
    year: "numeric",
    month: "2-digit",
  }).format(now);
  return new Date(`${parts}-01T00:00:00+03:00`).toISOString();
}

function build14DayBuckets(now: Date): { sinceIso: string; buckets: DailyStat[]; map: Map<string, DailyStat> } {
  const buckets: DailyStat[] = [];
  const map = new Map<string, DailyStat>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    const dateKey = darDateFmt.format(d);
    const label = darLabelFmt.format(d);
    const shortLabel = dateKey.slice(8, 10);
    const row: DailyStat = {
      dateKey,
      label,
      shortLabel,
      orders: 0,
      grossTzs: 0,
      profitTzs: 0,
      japCostTzs: 0,
      depositsTzs: 0,
    };
    buckets.push(row);
    map.set(dateKey, row);
  }
  const oldestKey = buckets[0]?.dateKey ?? darDateFmt.format(now);
  const sinceIso = new Date(`${oldestKey}T00:00:00+03:00`).toISOString();
  return { sinceIso, buckets, map };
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
  const now = new Date();
  const twoMinsAgoIso = new Date(depositSync.stuckCutoffMs).toISOString();
  const monthStartIso = getDarMonthStartIso(now);
  const { sinceIso: chartStartIso, buckets: dailyBuckets, map: dailyMap } = build14DayBuckets(now);

  const [
    users,
    orders,
    pendingOrders,
    pendingDeposits,
    stuckDeposits,
    completedDepositsRes,
    balances,
    smmBal,
    allServicesRes,
    allOrdersRes,
    recentDepositsRes,
    affiliateBalRes,
    pendingPayoutsRes,
    resellerKeys,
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
    supabase
      .from("transactions")
      .select("amount, created_at")
      .eq("type", "deposit")
      .eq("status", "completed")
      .limit(5000),
    supabase.from("profiles").select("balance"),
    isSmmConfigured() ? getSmmBalance().catch(() => null) : Promise.resolve(null),
    supabase.from("services").select("id, platform, rate_per_1000, provider_service_id, is_active"),
    supabase
      .from("orders")
      .select("id, service_id, service_name, platform, quantity, remains, cost, status, created_at, profiles(full_name, email)")
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase
      .from("transactions")
      .select("id, amount, method, reference, status, created_at, profiles(full_name, email)")
      .eq("type", "deposit")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("profiles").select("affiliate_balance").gt("affiliate_balance", 0),
    supabase.from("affiliate_payouts").select("amount").eq("type", "withdraw").eq("status", "pending"),
    listResellersWithKeys().catch(() => []),
    getPricingConfig(),
    getCachedSmmServicesMap(),
  ]);

  const serviceList = (allServicesRes.data ?? []) as Pick<
    Service,
    "id" | "platform" | "rate_per_1000" | "provider_service_id" | "is_active"
  >[];
  const serviceProviderMap = new Map<number, string | null>(
    serviceList.map((s) => [Number(s.id), s.provider_service_id]),
  );

  let healthyCount = 0;
  let lossCount = 0;
  let lowCount = 0;
  const activeServicesList = serviceList.filter((x) => x.is_active);
  for (const s of activeServicesList) {
    const ev = evaluateServiceProfit(s, japMap, pricingCfg);
    if (ev.status === "loss") lossCount++;
    else if (ev.status === "low") lowCount++;
    else if (ev.status === "healthy") healthyCount++;
  }

  let monthGrossTzs = 0;
  let monthJapCostTzs = 0;
  const monthStartMs = new Date(monthStartIso).getTime();
  const chartStartMs = new Date(chartStartIso).getTime();

  const orderHealth: OrderHealthCounts = {
    completed: 0,
    active: 0,
    partial: 0,
    cancelled: 0,
    total: 0,
  };
  const platformAgg = new Map<string, { orders: number; revenueTzs: number }>();

  const allOrders = (allOrdersRes.data ?? []).map((o) => ({
    id: Number(o.id),
    service_id: o.service_id ? Number(o.service_id) : null,
    service_name: String(o.service_name ?? ""),
    platform: String(o.platform ?? "instagram"),
    quantity: Number(o.quantity ?? 0),
    remains: o.remains !== null && o.remains !== undefined ? Number(o.remains) : null,
    cost: Number(o.cost ?? 0),
    status: String(o.status ?? "pending"),
    created_at: String(o.created_at ?? ""),
    profile: pickProfile(o.profiles),
  }));

  for (const o of allOrders) {
    orderHealth.total++;
    if (o.status === "completed") orderHealth.completed++;
    else if (o.status === "partial") orderHealth.partial++;
    else if (o.status === "cancelled") orderHealth.cancelled++;
    else orderHealth.active++;

    const qty = Number(o.quantity ?? 0);
    const remains = o.remains !== null && o.remains !== undefined ? Number(o.remains) : 0;
    const deliveredQty =
      o.status === "cancelled"
        ? 0
        : o.status === "partial" && remains > 0
          ? Math.max(0, qty - Math.min(remains, qty))
          : qty;
    const ratio = qty > 0 ? deliveredQty / qty : 0;
    const orderGross = Number(o.cost ?? 0) * ratio;

    const pid = o.service_id ? serviceProviderMap.get(Number(o.service_id)) : null;
    const japItem = pid ? japMap.get(pid) : undefined;
    const japUsdRate = japItem ? Number(japItem.rate) : 0;
    const orderJapCost =
      japUsdRate > 0 ? ((japUsdRate * pricingCfg.usdToTzs) * deliveredQty) / 1000 : 0;
    const orderProfit = orderGross - orderJapCost;

    const pCur = platformAgg.get(o.platform) ?? { orders: 0, revenueTzs: 0 };
    pCur.orders++;
    pCur.revenueTzs += orderGross;
    platformAgg.set(o.platform, pCur);

    const createdMs = new Date(o.created_at).getTime();
    if (createdMs >= monthStartMs && o.status !== "cancelled") {
      monthGrossTzs += orderGross;
      monthJapCostTzs += orderJapCost;
    }

    if (createdMs >= chartStartMs) {
      const dateKey = darDateFmt.format(new Date(o.created_at));
      const bucket = dailyMap.get(dateKey);
      if (bucket) {
        bucket.orders++;
        if (o.status !== "cancelled") {
          bucket.grossTzs += Math.round(orderGross);
          bucket.japCostTzs += Math.round(orderJapCost);
          bucket.profitTzs += Math.round(orderProfit);
        }
      }
    }
  }

  for (const dep of completedDepositsRes.data ?? []) {
    const createdMs = new Date(dep.created_at).getTime();
    if (createdMs >= chartStartMs) {
      const dateKey = darDateFmt.format(new Date(dep.created_at));
      const bucket = dailyMap.get(dateKey);
      if (bucket) {
        bucket.depositsTzs += Math.round(Number(dep.amount ?? 0));
      }
    }
  }

  const monthProfitTzs = monthGrossTzs - monthJapCostTzs;

  const platformStats: PlatformStat[] = PLATFORMS.map((p) => {
    const agg = platformAgg.get(p.id) ?? { orders: 0, revenueTzs: 0 };
    const serviceCount = activeServicesList.filter((s) => s.platform === p.id).length;
    return {
      platform: p.id,
      name: p.name,
      orders: agg.orders,
      revenueTzs: Math.round(agg.revenueTzs),
      serviceCount,
    };
  }).sort((a, b) => b.orders - a.orders || b.serviceCount - a.serviceCount);

  const totalDeposits = (completedDepositsRes.data ?? []).reduce((s, r) => s + Number(r.amount), 0);
  const totalBalances = (balances.data ?? []).reduce((s, r) => s + Number(r.balance), 0);
  const japUsd = smmBal?.balance !== undefined ? Number(smmBal.balance) : null;
  const japTzsText =
    japUsd !== null ? formatTZS(Math.round(japUsd * pricingCfg.usdToTzs)) : "Haijaunganishwa";
  const japUsdSubText =
    japUsd !== null
      ? `$${japUsd.toFixed(2)} USD · 1 USD = ${formatTZS(pricingCfg.usdToTzs)}`
      : "Weka SMM_PROVIDER_API_KEY";

  const affiliateLiability =
    (affiliateBalRes.data ?? []).reduce((s, r) => s + Number(r.affiliate_balance ?? 0), 0) +
    (pendingPayoutsRes.data ?? []).reduce((s, r) => s + Number(r.amount ?? 0), 0);
  const pendingWithdrawsCount = (pendingPayoutsRes.data ?? []).length;

  const harakaOk = isHarakaConfigured();
  const presssoOk = isPresssoConfigured();
  const japOk = isSmmConfigured() && (japMap.size > 0 || japUsd !== null);

  const recentDeposits = (recentDepositsRes.data ?? []).map((d) => ({
    id: Number(d.id),
    amount: Number(d.amount ?? 0),
    method: d.method ? String(d.method) : null,
    reference: d.reference ? String(d.reference) : null,
    status: String(d.status ?? "pending"),
    created_at: String(d.created_at ?? ""),
    profile: pickProfile(d.profiles),
  }));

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
    <div className="space-y-6">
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

      {/* Grafu na Utendaji wa Mfumo */}
      <AdminOverviewCharts
        days={dailyBuckets}
        platformStats={platformStats}
        orderHealth={orderHealth}
      />

      {/* Hali ya Miunganisho ya Mfumo & Engines */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-950 text-emerald-400">
            <Activity className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-slate-950">
              <Bi sw="Hali ya Mfumo & Miunganisho" en="System Health & Integrations" />
            </h2>
            <p className="text-xs text-slate-500">
              <Bi
                sw="Ufuatiliaji wa moja kwa moja wa API, malipo, ulinzi wa bei na washirika."
                en="Live status of provider APIs, payment gateways, pricing guard, and partner engines."
              />
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/admin/services" className="rounded-2xl bg-[#e5ebf2]/70 p-4 transition hover:bg-[#dfe6ef]">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
              <span>JAP Provider API</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  japOk ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"
                }`}
              >
                {japOk ? "Live" : "Offline"}
              </span>
            </div>
            <div className="mt-2 text-lg font-extrabold text-slate-950">
              {formatNumber(activeServicesList.length)} <span className="text-xs font-medium text-slate-500">hai</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {pricingCfg.autoSyncPrices ? "Auto-Sync: Imewashwa" : "Auto-Sync: Imezimwa"} · Salama: {healthyCount}
            </div>
          </Link>

          <Link href="/admin/payments" className="rounded-2xl bg-[#e5ebf2]/70 p-4 transition hover:bg-[#dfe6ef]">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
              <span>Payment Gateways</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  harakaOk || presssoOk ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                }`}
              >
                {harakaOk || presssoOk ? "Tayari" : "Haijawekwa"}
              </span>
            </div>
            <div className="mt-2 space-y-0.5 text-xs font-semibold text-slate-800">
              <div>HarakaPay: {harakaOk ? "Imeunganishwa" : "Haijawekwa"}</div>
              <div>Pressso Pay: {presssoOk ? "Imeunganishwa" : "Haijawekwa"}</div>
            </div>
          </Link>

          <Link href="/admin/resellers" className="rounded-2xl bg-[#e5ebf2]/70 p-4 transition hover:bg-[#dfe6ef]">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-emerald-600" /> Reseller API
              </span>
              <span className="rounded-full bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                /api/v2
              </span>
            </div>
            <div className="mt-2 text-lg font-extrabold text-slate-950">
              {formatNumber(resellerKeys.length)}{" "}
              <span className="text-xs font-medium text-slate-500">resellers</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Punguzo -{pricingCfg.resellerDiscountPct}% · Faida chini {pricingCfg.resellerMinProfitPct}%
            </div>
          </Link>

          <Link href="/admin/affiliates" className="rounded-2xl bg-[#e5ebf2]/70 p-4 transition hover:bg-[#dfe6ef]">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <Gift className="h-3.5 w-3.5 text-emerald-600" /> Affiliate (5%)
              </span>
              {pendingWithdrawsCount > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {pendingWithdrawsCount} maombi
                </span>
              )}
            </div>
            <div className="mt-2 text-lg font-extrabold text-slate-950">{formatTZS(affiliateLiability)}</div>
            <div className="mt-1 text-[11px] text-slate-500">
              <Bi sw="Jumla ya salio unalodaiwa" en="Total affiliate balance owed" />
            </div>
          </Link>
        </div>
      </div>

      {/* Shughuli za Hivi Karibuni (Oda 5 & Amana 5) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-950">
              <Bi sw="Oda 5 za Hivi Karibuni" en="Latest 5 Orders" />
            </h3>
            <Link href="/admin/orders" className="text-xs font-bold text-emerald-700 hover:underline">
              <Bi sw="Ona Zote →" en="View All →" />
            </Link>
          </div>
          {allOrders.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              <Bi sw="Bado hakuna oda zilizowekwa." en="No orders placed yet." />
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 text-xs">
              {allOrders.slice(0, 5).map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PlatformIcon platform={o.platform} className="h-7 w-7 rounded-lg" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-950">
                        #{o.id} · {o.service_name}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        {o.profile?.full_name || o.profile?.email || "-"} · {formatNumber(o.quantity)}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-bold text-slate-950">{formatTZS(o.cost)}</div>
                    <div className="mt-0.5"><StatusBadge status={o.status} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-950">
              <Bi sw="Amana 5 za Hivi Karibuni" en="Latest 5 Deposits" />
            </h3>
            <Link href="/admin/payments" className="text-xs font-bold text-emerald-700 hover:underline">
              <Bi sw="Ona Zote →" en="View All →" />
            </Link>
          </div>
          {recentDeposits.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              <Bi sw="Bado hakuna miamala ya amana." en="No deposit transactions yet." />
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 text-xs">
              {recentDeposits.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-950">
                      {d.profile?.full_name || d.profile?.email || "-"}
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-500">
                      {d.method ?? "-"} · {d.reference || `#${d.id}`} · {formatDate(d.created_at)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-bold text-slate-950">{formatTZS(d.amount)}</div>
                    <div className="mt-0.5"><TxStatusBadge status={d.status} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
