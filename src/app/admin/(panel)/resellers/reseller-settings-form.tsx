"use client";

import { useActionState } from "react";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { saveResellerSettingsAction } from "@/app/admin/actions";
import { useLanguage } from "@/components/language-provider";
import { FormMessage } from "@/components/form-message";
import type { ActionState } from "@/lib/types";

const initialState: ActionState = {};

export function ResellerSettingsForm({
  discountPct,
  minProfitPct,
}: {
  discountPct: number;
  minProfitPct: number;
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const [state, action, pending] = useActionState(saveResellerSettingsAction, initialState);

  return (
    <div className="card space-y-4 border border-slate-300/70">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-emerald-400">
          <SlidersHorizontal className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-base font-extrabold text-slate-950">
            {isEn ? "Reseller API Pricing & Profit Protection" : "Mipangilio ya Bei & Ulinzi wa Faida (Reseller API)"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            {isEn
              ? "Resellers using /api/v2 receive a wholesale discount off retail prices while keeping at least the minimum profit floor above JAP cost."
              : "Wauzaji wanaotumia /api/v2 wanapata punguzo dhidi ya bei ya mbele (Front), huku mfumo ukilinda faida ya chini juu ya gharama ya JAP."}
          </p>
        </div>
      </div>

      <form action={action} className="grid gap-4 rounded-xl bg-[#e5ebf2]/70 p-4 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-5">
          <label className="label" htmlFor="reseller_discount_pct">
            {isEn ? "Reseller Discount (%)" : "Punguzo la Reseller API (%)"}
          </label>
          <input
            id="reseller_discount_pct"
            name="reseller_discount_pct"
            type="number"
            min={0}
            max={50}
            defaultValue={discountPct}
            className="input"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            {isEn ? "Discount applied below front-end prices (0–50%)." : "Punguzo dhidi ya bei ya kawaida (0–50%)."}
          </p>
        </div>

        <div className="sm:col-span-5">
          <label className="label" htmlFor="reseller_min_profit_pct">
            {isEn ? "Minimum API Profit Floor (%)" : "Faida ya Chini ya API (%)"}
          </label>
          <input
            id="reseller_min_profit_pct"
            name="reseller_min_profit_pct"
            type="number"
            min={0}
            max={500}
            defaultValue={minProfitPct}
            className="input"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            {isEn ? "Loss-protection profit floor above JAP cost." : "Kinga ya hasara juu ya gharama ya provider."}
          </p>
        </div>

        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className="btn-primary w-full !px-3 !py-2.5 !text-xs">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : isEn ? "Save" : "Hifadhi"}
          </button>
        </div>
      </form>

      <FormMessage error={state?.error} message={state?.message} />
    </div>
  );
}
