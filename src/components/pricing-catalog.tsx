"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Tag } from "lucide-react";
import { PlatformIcon } from "@/components/platform-icon";
import { useLanguage } from "@/components/language-provider";
import { PLATFORMS, type PlatformId } from "@/lib/constants";
import { calcCost, cn, formatNumber, formatTZS } from "@/lib/format";

export type PricingItem = {
  id: number | string;
  platform: string;
  name: string;
  description?: string | null;
  rate_per_1000: number;
  min_quantity: number;
};

function inferUnit(name: string, hoursLabel: string, qtyLabel: string) {
  const n = name.toLowerCase();
  if (n.includes("watch time")) return hoursLabel;
  if (n.includes("visitor") || n.includes("traffic")) return "Visitors";
  if (n.includes("profile visit")) return "Visits";
  if (n.includes("subscriber")) return "Subscribers";
  if (n.includes("member")) return "Members";
  if (n.includes("comment")) return "Comments";
  if (n.includes("view")) return "Views";
  if (n.includes("follower")) return "Followers";
  if (n.includes("like")) return "Likes";
  return qtyLabel;
}

export function PricingCatalog({ items }: { items: PricingItem[] }) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<"all" | PlatformId>("all");

  const filtered = useMemo(
    () => (selected === "all" ? items : items.filter((i) => i.platform === selected)),
    [items, selected],
  );

  return (
    <div className="space-y-4">
      <div className="mx-auto flex max-w-2xl items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-center text-xs font-semibold text-emerald-900">
        <Tag className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          {t.pricingCatalog.bulkPrefix} <strong className="font-extrabold">10,000+</strong>{" "}
          {t.pricingCatalog.bulkMiddle} <strong className="font-extrabold">20%</strong>{" "}
          {t.pricingCatalog.bulkSuffix}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setSelected("all")}
          className={cn(
            "rounded-full px-4 py-2 text-xs font-bold transition",
            selected === "all"
              ? "bg-slate-950 text-white shadow-sm"
              : "neu-sm text-slate-700 hover:text-slate-950",
          )}
        >
          {t.pricingCatalog.all} ({items.length})
        </button>
        {PLATFORMS.map((p) => {
          const count = items.filter((i) => i.platform === p.id).length;
          if (count === 0) return null;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelected(p.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                selected === p.id
                  ? "bg-slate-950 text-white shadow-sm"
                  : "neu-sm text-slate-700 hover:text-slate-950",
              )}
            >
              <PlatformIcon platform={p.id} className="h-4 w-4 rounded" />
              {p.name.split(" ")[0]} ({count})
            </button>
          );
        })}
      </div>

      <div className="neu overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-slate-300/70 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-5 py-4">{t.pricingCatalog.colService}</th>
                <th className="px-5 py-4">{t.pricingCatalog.colStart}</th>
                <th className="px-5 py-4">{t.pricingCatalog.colRate}</th>
                <th className="px-5 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {filtered.map((s) => {
                const startPrice = calcCost(Number(s.rate_per_1000), Number(s.min_quantity));
                const unit = inferUnit(s.name, t.pricingCatalog.hours, t.pricingCatalog.qty);
                return (
                  <tr key={s.id} className="hover:bg-white/40">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <PlatformIcon platform={s.platform} className="h-8 w-8 rounded-lg" />
                        <div>
                          <div className="font-semibold text-slate-950">{s.name}</div>
                          {s.description && (
                            <div className="line-clamp-1 max-w-xs text-xs text-slate-500">
                              {s.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-bold text-slate-950">{formatTZS(startPrice)}</div>
                      <div className="text-xs text-slate-500">
                        {t.pricingCatalog.per} {formatNumber(s.min_quantity)} {unit}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-bold text-emerald-700">{formatTZS(s.rate_per_1000)}</div>
                      <div className="text-xs text-slate-500">
                        {t.pricingCatalog.per} 1,000 {unit}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href="/register"
                        className="neu-sm inline-flex items-center gap-1 !rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:text-emerald-700"
                      >
                        {t.pricingCatalog.order}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
