"use client";

import { useState } from "react";
import { BarChart3, CheckCircle2, Layers } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { PlatformIcon } from "@/components/platform-icon";
import { cn, formatNumber, formatTZS } from "@/lib/format";

export type DailyStat = {
  dateKey: string;
  label: string;
  shortLabel: string;
  orders: number;
  grossTzs: number;
  profitTzs: number;
  japCostTzs: number;
  depositsTzs: number;
};

export type PlatformStat = {
  platform: string;
  name: string;
  orders: number;
  revenueTzs: number;
  serviceCount: number;
};

export type OrderHealthCounts = {
  completed: number;
  active: number;
  partial: number;
  cancelled: number;
  total: number;
};

type ChartMetric = "revenue" | "orders" | "deposits";

export function AdminOverviewCharts({
  days,
  platformStats,
  orderHealth,
}: {
  days: DailyStat[];
  platformStats: PlatformStat[];
  orderHealth: OrderHealthCounts;
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const [metric, setMetric] = useState<ChartMetric>("revenue");
  const [activeIdx, setActiveIdx] = useState<number>(Math.max(0, days.length - 1));

  const selected = days[activeIdx] ?? days[days.length - 1];

  const maxVal = Math.max(
    1,
    ...days.map((d) =>
      metric === "revenue" ? d.grossTzs : metric === "orders" ? d.orders : d.depositsTzs,
    ),
  );

  const periodGross = days.reduce((s, d) => s + d.grossTzs, 0);
  const periodProfit = days.reduce((s, d) => s + d.profitTzs, 0);
  const periodOrders = days.reduce((s, d) => s + d.orders, 0);
  const periodDeposits = days.reduce((s, d) => s + d.depositsTzs, 0);

  const maxPlatformOrders = Math.max(1, ...platformStats.map((p) => p.orders));
  const maxPlatformServices = Math.max(1, ...platformStats.map((p) => p.serviceCount));
  const hasAnyOrders = orderHealth.total > 0;

  const pct = (n: number) =>
    orderHealth.total > 0 ? Math.round((n / orderHealth.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* 1. Mwenendo wa Siku 14 (Interactive Bar Graph) */}
      <div className="card space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <BarChart3 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-950">
                {isEn ? "14-Day System Performance" : "Utendaji wa Mfumo (Siku 14 Zilizopita)"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isEn
                  ? `14d Total: ${formatTZS(periodGross)} revenue · ${formatTZS(periodProfit)} profit · ${formatNumber(periodOrders)} orders · ${formatTZS(periodDeposits)} deposits`
                  : `Jumla siku 14: Mauzo ${formatTZS(periodGross)} · Faida ${formatTZS(periodProfit)} · Oda ${formatNumber(periodOrders)} · Amana ${formatTZS(periodDeposits)}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-full bg-[#e5ebf2] p-1">
            {(
              [
                { id: "revenue", sw: "Mauzo & Faida", en: "Revenue & Profit" },
                { id: "orders", sw: "Oda", en: "Orders" },
                { id: "deposits", sw: "Amana", en: "Deposits" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMetric(tab.id)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold transition",
                  metric === tab.id
                    ? "bg-slate-950 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-950",
                )}
              >
                {isEn ? tab.en : tab.sw}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Day Live Inspection Strip */}
        {selected && (
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#e5ebf2]/80 px-4 py-3 text-xs sm:grid-cols-5">
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                {isEn ? "Selected Day" : "Tarehe"}
              </div>
              <div className="font-extrabold text-slate-950">{selected.label}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                {isEn ? "Gross Revenue" : "Mauzo (Jumla)"}
              </div>
              <div className="font-bold text-slate-950">{formatTZS(selected.grossTzs)}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                {isEn ? "Net Profit" : "Faida Halisi"}
              </div>
              <div className="font-bold text-emerald-700">{formatTZS(selected.profitTzs)}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                {isEn ? "Orders" : "Oda"}
              </div>
              <div className="font-bold text-slate-950">{formatNumber(selected.orders)}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">
                {isEn ? "Deposits" : "Amana"}
              </div>
              <div className="font-bold text-slate-950">{formatTZS(selected.depositsTzs)}</div>
            </div>
          </div>
        )}

        {/* Bar Chart Canvas */}
        <div className="relative pt-2">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>
              {metric === "orders" ? formatNumber(maxVal) : formatTZS(maxVal)}
            </span>
            {metric === "revenue" && (
              <div className="flex items-center gap-3 text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                  {isEn ? "Net Profit" : "Faida"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-800" />
                  {isEn ? "JAP Cost" : "Gharama JAP"}
                </span>
              </div>
            )}
          </div>

          <div className="relative flex h-44 items-end gap-1.5 border-b border-t border-dashed border-slate-300/80 px-1 pt-3 sm:gap-2">
            {/* Middle 50% grid line */}
            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200" />

            {days.map((d, idx) => {
              const val =
                metric === "revenue" ? d.grossTzs : metric === "orders" ? d.orders : d.depositsTzs;
              const heightPct = val > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 3;
              const profitRatio =
                metric === "revenue" && d.grossTzs > 0
                  ? Math.max(0, Math.min(100, Math.round((d.profitTzs / d.grossTzs) * 100)))
                  : 100;
              const isSelected = idx === activeIdx;

              return (
                <button
                  key={d.dateKey}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`${d.label}: ${metric === "orders" ? d.orders : formatTZS(val)}`}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={cn(
                      "flex w-full max-w-[30px] flex-col justify-end overflow-hidden rounded-t-lg transition-all duration-200",
                      val === 0
                        ? "bg-slate-200/80"
                        : metric === "revenue"
                          ? "bg-slate-800"
                          : metric === "orders"
                            ? "bg-slate-900"
                            : "bg-emerald-600",
                      isSelected && "ring-2 ring-emerald-500 ring-offset-2 ring-offset-[#eef2f6]",
                    )}
                  >
                    {metric === "revenue" && val > 0 && (
                      <div
                        style={{ height: `${profitRatio}%` }}
                        className="w-full bg-emerald-500 transition-all"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 px-1 text-[10px] font-semibold text-slate-500 sm:gap-2">
            {days.map((d, idx) => (
              <button
                key={d.dateKey}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={cn(
                  "flex-1 text-center transition",
                  idx === activeIdx ? "font-extrabold text-emerald-700" : "text-slate-500",
                )}
              >
                {d.shortLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Platform Breakdown & Order Delivery Health */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-950 text-emerald-400">
                <Layers className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-slate-950">
                  {isEn ? "Platforms & Demand" : "Mitandao & Mahitaji"}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {hasAnyOrders
                    ? isEn
                      ? "Orders & revenue share per platform"
                      : "Idadi ya oda na mauzo kwa kila mtandao"
                    : isEn
                      ? "Active services configured per platform"
                      : "Idadi ya huduma zilizo hai kwa kila mtandao"}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {platformStats.map((p) => {
              const barPct = hasAnyOrders
                ? p.orders > 0
                  ? Math.max(6, Math.round((p.orders / maxPlatformOrders) * 100))
                  : 0
                : Math.max(8, Math.round((p.serviceCount / maxPlatformServices) * 100));
              return (
                <div key={p.platform} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-slate-900">
                      <PlatformIcon platform={p.platform} className="h-5 w-5 rounded" />
                      <span>{p.name}</span>
                      <span className="text-[11px] font-normal text-slate-500">
                        ({p.serviceCount} {isEn ? "services" : "huduma"})
                      </span>
                    </div>
                    <div className="font-bold text-slate-800">
                      {hasAnyOrders
                        ? `${formatNumber(p.orders)} ${isEn ? "orders" : "oda"} · ${formatTZS(p.revenueTzs)}`
                        : `${p.serviceCount} ${isEn ? "active" : "hai"}`}
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      style={{ width: `${barPct}%` }}
                      className="h-full rounded-full bg-emerald-500 transition-all"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card flex flex-col justify-between space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-950">
                {isEn ? "Order Execution Rate" : "Ufanisi wa Utekelezaji wa Oda"}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isEn
                  ? `Breakdown across ${formatNumber(orderHealth.total)} total orders`
                  : `Mgawanyo wa jumla ya oda ${formatNumber(orderHealth.total)}`}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-200">
              {orderHealth.total > 0 && (
                <>
                  <div
                    style={{ width: `${pct(orderHealth.completed)}%` }}
                    className="bg-emerald-500 transition-all"
                    title="Completed"
                  />
                  <div
                    style={{ width: `${pct(orderHealth.active)}%` }}
                    className="bg-amber-400 transition-all"
                    title="Pending / In progress"
                  />
                  <div
                    style={{ width: `${pct(orderHealth.partial)}%` }}
                    className="bg-slate-400 transition-all"
                    title="Partial"
                  />
                  <div
                    style={{ width: `${pct(orderHealth.cancelled)}%` }}
                    className="bg-rose-500 transition-all"
                    title="Cancelled"
                  />
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#e5ebf2]/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  {isEn ? "Completed" : "Zimekamilika"}
                </div>
                <div className="mt-1 text-lg font-extrabold text-slate-950">
                  {formatNumber(orderHealth.completed)}{" "}
                  <span className="text-xs font-semibold text-emerald-700">
                    ({pct(orderHealth.completed)}%)
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#e5ebf2]/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  {isEn ? "Pending / Running" : "Zinasubiri / Inaendelea"}
                </div>
                <div className="mt-1 text-lg font-extrabold text-slate-950">
                  {formatNumber(orderHealth.active)}{" "}
                  <span className="text-xs font-semibold text-amber-700">
                    ({pct(orderHealth.active)}%)
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#e5ebf2]/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                  {isEn ? "Partial" : "Sehemu (Partial)"}
                </div>
                <div className="mt-1 text-lg font-extrabold text-slate-950">
                  {formatNumber(orderHealth.partial)}{" "}
                  <span className="text-xs font-semibold text-slate-600">
                    ({pct(orderHealth.partial)}%)
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-[#e5ebf2]/70 p-3">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  {isEn ? "Cancelled" : "Imeghairiwa"}
                </div>
                <div className="mt-1 text-lg font-extrabold text-slate-950">
                  {formatNumber(orderHealth.cancelled)}{" "}
                  <span className="text-xs font-semibold text-rose-700">
                    ({pct(orderHealth.cancelled)}%)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
