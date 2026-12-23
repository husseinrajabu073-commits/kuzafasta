import Link from "next/link";
import { Suspense } from "react";
import { Users, ClipboardList, TrendingUp, CreditCard, Wallet, ShieldAlert, AlertTriangle } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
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
  const [users, orders, pendingOrders, pendingDeposits, stuckDeposits, revenue, balances, smmBal, activeServices, pricingCfg, japMap] =
    await Promise.all([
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
      supabase.from("services").select("rate_per_1000, provider_service_id").eq("is_active", true),
      getPricingConfig(),
      getCachedSmmServicesMap(),
    ]);

  let lossCount = 0;
  let lowCount = 0;
  for (const s of (activeServices.data ?? []) as Pick<Service, "rate_per_1000" | "provider_service_id">[]) {
    const ev = evaluateServiceProfit(s, japMap, pricingCfg);
    if (ev.status === "loss") lossCount++;
    else if (ev.status === "low") lowCount++;
  }

  const totalDeposits = (revenue.data ?? []).reduce((s, r) => s + Number(r.amount), 0);
  const totalBalances = (balances.data ?? []).reduce((s, r) => s + Number(r.balance), 0);
  const japBalanceText = smmBal?.balance !== undefined
    ? `$${Number(smmBal.balance).toFixed(2)} ${smmBal.currency ?? "USD"}`
    : "Haijaunganishwa";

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

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Salio la JAP (Provider)
          </div>
          <div className="mt-1 text-2xl font-black text-white">{japBalanceText}</div>
          <div className="mt-0.5 text-xs text-slate-400">
            Salio hili linatumika kutuma oda za wateja kwenda JAP kiotomatiki.
          </div>
        </div>
        <Link href="/admin/services" className="rounded-full bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400">
          Simamia Huduma →
        </Link>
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
