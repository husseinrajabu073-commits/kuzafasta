"use client";

import { useActionState, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { adjustBalanceAction } from "@/app/admin/actions";

export function AdjustBalanceForm({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(adjustBalanceAction, null);

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="neu-sm inline-flex items-center gap-1 !rounded-full px-3 py-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800">
        <Plus className="h-3.5 w-3.5" /> Salio
      </button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-2 sm:min-w-[260px]">
      <input type="hidden" name="user_id" value={userId} />
      <div className="flex gap-2">
        <input name="amount" type="number" step="any" required placeholder="+5000 au -2000" className="input !py-2 !text-xs" />
        <button disabled={pending} className="btn-primary !px-3 !py-2 !text-xs">
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Hifadhi"}
        </button>
      </div>
      <input name="note" placeholder="Sababu (hiari)" className="input !py-2 !text-xs" />
      {state?.error && <span className="text-xs font-medium text-rose-700">{state.error}</span>}
      {state?.message && <span className="text-xs font-medium text-emerald-700">{state.message}</span>}
      <button type="button" onClick={() => setOpen(false)} className="text-left text-xs text-slate-500 hover:text-slate-800">Funga</button>
    </form>
  );
}
