"use client";

import { useActionState } from "react";
import { ShieldAlert, ShieldCheck, Loader2 } from "lucide-react";
import { savePricingConfigAction } from "@/app/admin/actions";
import { FormMessage } from "@/components/form-message";
import { formatTZS } from "@/lib/format";
import type { PricingConfig } from "@/lib/pricing-guard";
import type { ActionState } from "@/lib/types";

const initialState: ActionState = {};

export function ProfitGuardPanel({
  config,
  counts,
  japConnected,
}: {
  config: PricingConfig;
  counts: { healthy: number; low: number; loss: number; unlinked: number };
  japConnected: boolean;
}) {
  const [saveState, saveAction, saving] = useActionState(savePricingConfigAction, initialState);

  const atRisk = counts.loss + counts.low;

  return (
    <div className="card space-y-5 border border-slate-300/70">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              counts.loss > 0
                ? "bg-rose-600 text-white"
                : counts.low > 0
                  ? "bg-amber-500 text-slate-950"
                  : "bg-emerald-600 text-white"
            }`}
          >
            {atRisk > 0 ? <ShieldAlert className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-950">
                Mfumo wa Auto-Sync & Kulinda Faida (USD ↔ TZS)
              </h2>
              {config.autoSyncPrices && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  Inajichakata Yenyewe
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Mfumo husawazisha bei za wateja (Front na API) kiotomatiki bila kumtegemea Admin (`1 USD = {formatTZS(config.usdToTzs)}`),
              ukilinda angalau <span className="font-bold">{config.minProfitPct}%</span> ya faida.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
            Salama: {counts.healthy}
          </span>
          {counts.low > 0 && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
              Faida Ndogo: {counts.low}
            </span>
          )}
          {counts.loss > 0 && (
            <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-800">
              Hatari ya Hasara: {counts.loss}
            </span>
          )}
          {counts.unlinked > 0 && (
            <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-700">
              Hazina JAP ID: {counts.unlinked}
            </span>
          )}
        </div>
      </div>

      {!japConnected && (
        <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
          Orodha ya bei za JAP haijaweza kufikiwa kwa sasa. Kagua muunganisho wa `SMM_PROVIDER_API_KEY`.
        </div>
      )}

      <form action={saveAction} className="grid gap-4 rounded-xl bg-[#e5ebf2]/70 p-4 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="usd_to_tzs">
            1 USD (TZS)
          </label>
          <input
            id="usd_to_tzs"
            name="usd_to_tzs"
            type="number"
            min={1000}
            max={20000}
            step={10}
            defaultValue={config.usdToTzs}
            className="input"
          />
          <p className="mt-1 text-[11px] text-slate-500">Kiwango cha USDT + makato.</p>
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="min_profit_pct">
            Faida Front (%)
          </label>
          <input
            id="min_profit_pct"
            name="min_profit_pct"
            type="number"
            min={0}
            max={500}
            defaultValue={config.minProfitPct}
            className="input"
          />
          <p className="mt-1 text-[11px] text-slate-500">Faida ya chini wateja.</p>
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="reseller_discount_pct">
            Punguzo API (%)
          </label>
          <input
            id="reseller_discount_pct"
            name="reseller_discount_pct"
            type="number"
            min={0}
            max={50}
            defaultValue={config.resellerDiscountPct}
            className="input"
          />
          <p className="mt-1 text-[11px] text-slate-500">Punguzo dhidi ya Front.</p>
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="reseller_min_profit_pct">
            Faida Chini API (%)
          </label>
          <input
            id="reseller_min_profit_pct"
            name="reseller_min_profit_pct"
            type="number"
            min={0}
            max={500}
            defaultValue={config.resellerMinProfitPct}
            className="input"
          />
          <p className="mt-1 text-[11px] text-slate-500">Kinga ya hasara API.</p>
        </div>

        <div className="sm:col-span-2">
          <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-white/70 p-2.5 text-[11px] font-medium text-slate-800">
            <input
              type="checkbox"
              name="auto_sync_prices"
              defaultChecked={config.autoSyncPrices}
              className="mt-0.5 h-4 w-4 accent-emerald-600"
            />
            <span>Auto-Sync bei (Front &amp; API)</span>
          </label>
        </div>

        <div className="sm:col-span-2">
          <button type="submit" disabled={saving} className="btn-primary w-full !px-3 !py-2.5 !text-xs">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Hifadhi"}
          </button>
        </div>
      </form>

      <FormMessage error={saveState?.error} message={saveState?.message} />
    </div>
  );
}
