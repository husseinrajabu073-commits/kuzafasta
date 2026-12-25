import { Suspense } from "react";
import { Trash2, Pencil, PlusCircle, Search } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { PageSkeleton } from "@/components/skeleton";
import { PlatformIcon } from "@/components/platform-icon";
import { formatNumber, formatTZS } from "@/lib/format";
import { ServiceForm } from "./service-form";
import { JapServiceSearch } from "./jap-search";
import { applySingleServicePriceAction, deleteServiceAction } from "@/app/admin/actions";
import { ImageUploader } from "@/components/image-uploader";
import {
  evaluateResellerPricing,
  evaluateServiceProfit,
  getCachedSmmServicesMap,
  getPricingConfig,
  getTargetMarginsMap,
  syncServicePricesWithJap,
} from "@/lib/pricing-guard";
import { ProfitGuardPanel } from "./profit-guard-panel";
import type { Service } from "@/lib/types";

export const metadata = { title: "Simamia Huduma" };

export default function ServicesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Simamia Huduma</h1>
        <p className="mt-1 text-sm text-slate-600">Ongeza, hariri au futa huduma, bei na Provider Service IDs.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ServicesList />
      </Suspense>
    </div>
  );
}

async function ServicesList() {
  const supabase = await getAdminDb();
  await syncServicePricesWithJap().catch(() => null);
  const [{ data }, config, japMap, targetMap] = await Promise.all([
    supabase.from("services").select("*").order("platform").order("rate_per_1000"),
    getPricingConfig(true),
    getCachedSmmServicesMap(true),
    getTargetMarginsMap(),
  ]);
  const services = (data ?? []) as Service[];

  const evaluated = services.map((s) => ({
    service: s,
    eval: evaluateServiceProfit(s, japMap, config, targetMap),
    resellerEval: evaluateResellerPricing(s, japMap, config),
  }));

  const counts = {
    healthy: evaluated.filter((e) => e.eval.status === "healthy").length,
    low: evaluated.filter((e) => e.eval.status === "low").length,
    loss: evaluated.filter((e) => e.eval.status === "loss").length,
    unlinked: evaluated.filter((e) => e.eval.status === "unlinked").length,
  };

  return (
    <div className="space-y-6">
      <ProfitGuardPanel config={config} counts={counts} japConnected={japMap.size > 0} />

      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-slate-950">
          <Search className="h-5 w-5 text-emerald-600" /> Tafuta na Ongeza Huduma Kutoka JAP
        </summary>
        <div className="mt-4">
          <JapServiceSearch />
        </div>
      </details>

      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-slate-950">
          <PlusCircle className="h-5 w-5 text-emerald-600" /> Ongeza Huduma Mpya (Mkono)
        </summary>
        <div className="mt-5">
          <ServiceForm />
        </div>
      </details>

      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-slate-950">
          <PlusCircle className="h-5 w-5 text-emerald-600" /> Pakia Picha (ImgBB)
        </summary>
        <div className="mt-4">
          <ImageUploader label="Chagua Picha ya Kupakia" showCopy />
        </div>
      </details>

      <div className="space-y-3">
        {evaluated.map(({ service: s, eval: ev, resellerEval: rev }) => (
            <details key={s.id} className="card">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3">
                <PlatformIcon platform={s.platform} className="h-9 w-9 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-950">{s.name}</span>
                    {!s.is_active && <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">Imezimwa</span>}
                    {ev.status === "healthy" && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        Salama (+{ev.profitPct}%)
                      </span>
                    )}
                    {ev.status === "low" && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Faida Ndogo (+{ev.profitPct}%)
                      </span>
                    )}
                    {ev.status === "loss" && (
                      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        HASARA! ({ev.profitPct}%)
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    {formatNumber(s.min_quantity)} – {formatNumber(s.max_quantity)} · Provider ID: {s.provider_service_id || "—"}
                    {ev.japUsdRate !== null && ev.providerCostTzs !== null && ev.profitTzs !== null && (
                      <>
                        {" "}· JAP: ${ev.japUsdRate} (~{formatTZS(ev.providerCostTzs)}) · Faida:{" "}
                        <span className={ev.profitTzs > 0 ? "font-semibold text-emerald-700" : "font-bold text-rose-700"}>
                          {ev.profitTzs >= 0 ? "+" : ""}
                          {formatTZS(ev.profitTzs)}
                        </span>
                        {ev.breakEvenUsd ? ` · Ukomo $: TZS ${formatNumber(ev.breakEvenUsd)}` : ""}
                        {" "}·{" "}
                        <span className="font-semibold text-slate-700">
                          API: {formatTZS(rev.resellerRateTzs)}
                          {rev.effectiveDiscountPct > 0 ? ` (-${Math.round(rev.effectiveDiscountPct)}%)` : ""}
                          {rev.profitPct !== null ? ` (+${rev.profitPct}% faida)` : ""}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <span className="font-bold text-emerald-700">{formatTZS(s.rate_per_1000)}</span>
                <Pencil className="h-4 w-4 text-slate-400" />
              </summary>
              <div className="mt-5 space-y-4 border-t border-slate-300/70 pt-5">
                {(ev.status === "loss" || ev.status === "low") && ev.suggestedTzs && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-950">
                    <span>
                      Bei iliyopendekezwa ili kupata angalau +{config.minProfitPct}% juu ya gharama ya JAP:{" "}
                      <strong>{formatTZS(ev.suggestedTzs)}</strong>
                    </span>
                    <form action={applySingleServicePriceAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="rate_per_1000" value={ev.suggestedTzs} />
                      <button className="rounded-full bg-slate-950 px-3 py-1.5 font-bold text-white hover:bg-slate-800">
                        Weka {formatTZS(ev.suggestedTzs)}
                      </button>
                    </form>
                  </div>
                )}
                <ServiceForm service={s} />
                <form action={deleteServiceAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800">
                    <Trash2 className="h-3.5 w-3.5" /> Futa huduma hii
                  </button>
                </form>
              </div>
            </details>
        ))}
      </div>
    </div>
  );
}
