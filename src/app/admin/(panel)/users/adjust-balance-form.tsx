"use client";

import { useActionState, useState } from "react";
import { KeyRound, Loader2, Plus } from "lucide-react";
import { adjustBalanceAction, adminSetUserPinAction } from "@/app/admin/actions";

export function AdjustBalanceForm({ userId }: { userId: string }) {
  const [mode, setMode] = useState<"closed" | "balance" | "pin">("closed");
  const [balState, balAction, balPending] = useActionState(adjustBalanceAction, null);
  const [pinState, pinAction, pinPending] = useActionState(adminSetUserPinAction, null);

  if (mode === "closed") {
    return (
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setMode("balance")}
          className="neu-sm inline-flex items-center gap-1 !rounded-full px-3 py-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800"
        >
          <Plus className="h-3.5 w-3.5" /> Salio
        </button>
        <button
          type="button"
          onClick={() => setMode("pin")}
          className="neu-sm inline-flex items-center gap-1 !rounded-full px-3 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-950"
        >
          <KeyRound className="h-3.5 w-3.5" /> PIN
        </button>
      </div>
    );
  }

  if (mode === "pin") {
    return (
      <form action={pinAction} className="flex flex-col gap-2 sm:min-w-[220px]">
        <input type="hidden" name="user_id" value={userId} />
        <div className="flex gap-2">
          <input
            name="pin"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{4,6}"
            maxLength={6}
            required
            placeholder="PIN (tarakimu 4-6)"
            className="input !py-2 !text-xs"
          />
          <button disabled={pinPending} className="btn-primary !px-3 !py-2 !text-xs">
            {pinPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Weka"}
          </button>
        </div>
        {pinState?.error && <span className="text-xs font-medium text-rose-700">{pinState.error}</span>}
        {pinState?.message && <span className="text-xs font-medium text-emerald-700">{pinState.message}</span>}
        <button type="button" onClick={() => setMode("closed")} className="text-left text-xs text-slate-500 hover:text-slate-800">
          Funga
        </button>
      </form>
    );
  }

  return (
    <form action={balAction} className="flex flex-col gap-2 sm:min-w-[260px]">
      <input type="hidden" name="user_id" value={userId} />
      <div className="flex gap-2">
        <input name="amount" type="number" step="any" required placeholder="+5000 au -2000" className="input !py-2 !text-xs" />
        <button disabled={balPending} className="btn-primary !px-3 !py-2 !text-xs">
          {balPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Hifadhi"}
        </button>
      </div>
      <input name="note" placeholder="Sababu (hiari)" className="input !py-2 !text-xs" />
      {balState?.error && <span className="text-xs font-medium text-rose-700">{balState.error}</span>}
      {balState?.message && <span className="text-xs font-medium text-emerald-700">{balState.message}</span>}
      <button type="button" onClick={() => setMode("closed")} className="text-left text-xs text-slate-500 hover:text-slate-800">
        Funga
      </button>
    </form>
  );
}
