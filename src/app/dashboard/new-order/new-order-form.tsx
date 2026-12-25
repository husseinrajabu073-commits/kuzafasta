"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Loader2, ShoppingCart, Info, Wallet, Tag } from "lucide-react";
import { PLATFORMS } from "@/lib/constants";
import { BULK_DISCOUNT_TIERS, calcBulkDiscount } from "@/lib/discounts";
import { calcCost, cn, formatNumber, formatTZS } from "@/lib/format";
import { FormMessage } from "@/components/form-message";
import { PlatformIcon } from "@/components/platform-icon";
import { useLanguage } from "@/components/language-provider";
import type { Service } from "@/lib/types";

export function NewOrderForm({
  services,
  balance,
  maxDiscountByServiceId = {},
}: {
  services: Service[];
  balance: number;
  maxDiscountByServiceId?: Record<number, number>;
}) {
  const router = useRouter();
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const available = PLATFORMS.filter((p) => services.some((s) => s.platform === p.id));
  const [platform, setPlatform] = useState(available[0]?.id ?? "instagram");
  const platformServices = useMemo(() => services.filter((s) => s.platform === platform), [services, platform]);
  const [serviceId, setServiceId] = useState<number | null>(platformServices[0]?.id ?? null);
  const service = platformServices.find((s) => s.id === serviceId) ?? platformServices[0];
  const [link, setLink] = useState("");
  const [quantity, setQuantity] = useState<number>(service?.min_quantity ?? 0);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ error?: string; message?: string }>({});

  const maxSafeDiscountPct = service ? (maxDiscountByServiceId[service.id] ?? 0) : 0;
  const quote = service
    ? calcBulkDiscount(Number(service.rate_per_1000), quantity || 0, maxSafeDiscountPct)
    : { discountPct: 0, originalCost: 0, finalCost: 0, savedTzs: 0, effectiveRatePer1000: 0 };
  const cost = quote.finalCost;
  const enough = balance >= cost;
  const qtyValid = service ? quantity >= service.min_quantity && quantity <= service.max_quantity : false;
  const availableTiers = service && maxSafeDiscountPct > 0
    ? BULK_DISCOUNT_TIERS.filter((t) => t.minQty <= service.max_quantity).map((t) => ({
        ...t,
        effectivePct: Math.min(t.pct, maxSafeDiscountPct),
      }))
    : [];

  function choosePlatform(id: typeof platform) {
    setPlatform(id);
    const first = services.find((s) => s.platform === id);
    setServiceId(first?.id ?? null);
    setQuantity(first?.min_quantity ?? 0);
    setResult({});
  }

  function chooseService(id: number) {
    setServiceId(id);
    const s = services.find((x) => x.id === id);
    if (s) setQuantity(s.min_quantity);
    setResult({});
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!service) return;
    setResult({});
    if (!qtyValid)
      return setResult({
        error: isEn
          ? `Quantity must be between ${formatNumber(service.min_quantity)} and ${formatNumber(service.max_quantity)}.`
          : `Idadi lazima iwe kati ya ${formatNumber(service.min_quantity)} na ${formatNumber(service.max_quantity)}.`,
      });
    if (!enough)
      return setResult({
        error: isEn ? "Insufficient balance. Add funds first." : "Salio halitoshi. Weka salio kwanza.",
      });

    setPending(true);
    try {
      const res = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service_id: service.id, link: link.trim(), quantity }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResult({ error: json.error ?? "Imeshindikana kuweka oda." });
      } else {
        const savedMsg =
          Number(json.savedTzs ?? 0) > 0
            ? ` (Umeokoa ${formatTZS(json.savedTzs)} kwa punguzo la -${json.discountPct}%!)`
            : "";
        setResult({
          message: `Oda #${json.order.id} imewekwa kikamilifu! ${formatTZS(json.order.cost)} imekatwa kwenye salio lako.${savedMsg}`,
        });
        setLink("");
        router.refresh();
      }
    } catch {
      setResult({ error: "Tatizo la mtandao. Jaribu tena." });
    } finally {
      setPending(false);
    }
  }

  if (services.length === 0) {
    return (
      <div className="card py-12 text-center text-sm text-slate-500">
        Hakuna huduma zilizopo kwa sasa. Wasiliana na msaada.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-5">
      <div className="card space-y-5 lg:col-span-3">
        {/* Platform */}
        <div>
          <label className="label">{isEn ? "1. Select Platform" : "1. Chagua Mtandao"}</label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {available.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => choosePlatform(p.id)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl p-3 text-xs font-semibold transition",
                  platform === p.id
                    ? "neu-inset border border-emerald-500/50 text-emerald-700"
                    : "neu-sm text-slate-600 hover:text-slate-950",
                )}
              >
                <PlatformIcon platform={p.id} className="h-8 w-8 rounded-lg" />
                {p.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Service */}
        <div>
          <label className="label" htmlFor="service">{isEn ? "2. Select Service" : "2. Chagua Huduma"}</label>
          <select id="service" className="input" value={service?.id ?? ""} onChange={(e) => chooseService(Number(e.target.value))}>
            {platformServices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {isEn ? "From" : "Kuanzia"} {formatTZS(calcCost(Number(s.rate_per_1000), s.min_quantity))} ({formatNumber(s.min_quantity)}) • {formatTZS(s.rate_per_1000)} / 1,000
              </option>
            ))}
          </select>
          {service && (
            <div className="neu-inset mt-3 p-4 text-sm">
              <div className="flex items-start gap-2 text-slate-700">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{service.description || (isEn ? "No description." : "Hakuna maelezo.")}</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <Mini
                  label={`${isEn ? "Start from" : "Anza na"} (${formatNumber(service.min_quantity)})`}
                  value={formatTZS(calcCost(Number(service.rate_per_1000), service.min_quantity))}
                />
                <Mini label={isEn ? "Per 1,000" : "Kwa 1,000"} value={formatTZS(service.rate_per_1000)} />
                <Mini label={isEn ? "Max Limit" : "Ukomo (Juu)"} value={formatNumber(service.max_quantity)} />
              </div>
            </div>
          )}
        </div>

        {/* Link */}
        <div>
          <label className="label" htmlFor="link">
            {platform === "website"
              ? isEn
                ? "3. Website URL"
                : "3. Link ya Tovuti (Website URL)"
              : isEn
                ? "3. Link (Profile / Post / Video)"
                : "3. Link (Profile / Post / Video)"}
          </label>
          <input
            id="link"
            type="url"
            required
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={platform === "website" ? "https://www.tovutiyako.com" : "https://www.instagram.com/username"}
            className="input"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            {platform === "website"
              ? isEn
                ? "Enter the full website URL (https://...) where you want visitors sent."
                : "Weka link kamili ya tovuti yako (https://...) unakotaka wageni watumwe."
              : isEn
                ? "Make sure your account is Public. We never ask for your password."
                : "Hakikisha akaunti iko Public. Hatuhitaji password yako."}
          </p>
        </div>

        {/* Quantity */}
        <div>
          <label className="label" htmlFor="quantity">{isEn ? "4. Quantity" : "4. Idadi unayohitaji"}</label>
          <input
            id="quantity"
            type="number"
            required
            min={service?.min_quantity}
            max={service?.max_quantity}
            value={quantity || ""}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className={cn("input", quantity > 0 && !qtyValid && "!border-rose-500")}
          />
          {service && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {Array.from(new Set([service.min_quantity, 500, 1000, 10000, 25000, 50000]))
                .filter((q) => q >= service.min_quantity && q <= service.max_quantity)
                .slice(0, 6)
                .map((q) => {
                  const qQuote = calcBulkDiscount(Number(service.rate_per_1000), q, maxSafeDiscountPct);
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuantity(q)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-semibold transition",
                        quantity === q
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-950",
                      )}
                    >
                      {formatNumber(q)} = {formatTZS(qQuote.finalCost)}
                      {qQuote.discountPct > 0 && (
                        <span className="ml-1 rounded bg-emerald-600 px-1 py-0.5 text-[10px] font-bold text-white">
                          -{qQuote.discountPct}%
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          )}

          {availableTiers.length > 0 && (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                <Tag className="h-3.5 w-3.5 text-emerald-600" />
                Punguzo la Wingi (kuanzia 10,000+) — kadiri unavyochukua wengi, bei inashuka zaidi!
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {availableTiers.map((t) => (
                  <button
                    key={t.minQty}
                    type="button"
                    onClick={() => setQuantity(t.minQty)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-bold transition",
                      quantity >= t.minQty && quote.discountPct >= t.effectivePct
                        ? "bg-emerald-600 text-white"
                        : "bg-white text-emerald-800 hover:bg-emerald-100",
                    )}
                  >
                    {t.label}: -{t.effectivePct}%
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Summary */}
      <div className="lg:col-span-2">
        <div className="card sticky top-20 space-y-4">
          <h3 className="font-bold text-slate-950">{isEn ? "Order Summary" : "Muhtasari wa Oda"}</h3>
          <Row label={isEn ? "Service" : "Huduma"} value={service?.name ?? "-"} />
          <Row label={isEn ? "Quantity" : "Idadi"} value={formatNumber(quantity || 0)} />
          {quote.discountPct > 0 && (
            <>
              <div className="flex items-start justify-between gap-3 text-sm">
                <span className="text-slate-500">{isEn ? "Regular Price" : "Bei ya Kawaida"}</span>
                <span className="text-slate-400 line-through">{formatTZS(quote.originalCost)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
                <span>{isEn ? `Bulk Discount (-${quote.discountPct}%)` : `Punguzo la Wingi (-${quote.discountPct}%)`}</span>
                <span>{isEn ? `Save ${formatTZS(quote.savedTzs)}` : `Okoa ${formatTZS(quote.savedTzs)}`}</span>
              </div>
            </>
          )}
          <div className="border-t border-slate-300/70 pt-4">
            <div className="text-xs font-medium text-slate-500">{isEn ? "Total Cost" : "Jumla ya Gharama"}</div>
            <div className="text-3xl font-black text-emerald-700">{formatTZS(cost)}</div>
          </div>
          <div className={cn("flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium", enough ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900")}>
            <span className="flex items-center gap-1.5"><Wallet className="h-4 w-4" /> {isEn ? "Your Balance" : "Salio lako"}</span>
            <span className="font-bold">{formatTZS(balance)}</span>
          </div>

          <FormMessage error={result.error} message={result.message} />

          {enough ? (
            <button type="submit" disabled={pending || !qtyValid || !link} className="btn-primary w-full">
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
              {pending ? (isEn ? "Submitting order..." : "Inatuma oda...") : isEn ? "Place Order" : "Weka Oda"}
            </button>
          ) : (
            <Link href="/dashboard/add-funds" className="btn-primary w-full">
              <Wallet className="h-4 w-4" /> {isEn ? "Add Funds First" : "Weka Salio Kwanza"}
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="neu-sm !rounded-lg px-2 py-2">
      <div className="text-slate-500">{label}</div>
      <div className="mt-0.5 font-bold text-slate-950">{value}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-semibold text-slate-950">{value}</span>
    </div>
  );
}
