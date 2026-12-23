"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";

export function SyncOrdersButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function sync() {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/smm/sync", { method: "POST" });
      const json = (await res.json()) as { checked?: number; updated?: number; error?: string };
      if (!res.ok) {
        setMsg(json.error ?? "Imeshindikana kusasisha.");
      } else {
        setMsg(`Zimekaguliwa ${json.checked ?? 0}, zimesasishwa ${json.updated ?? 0}.`);
        router.refresh();
      }
    } catch {
      setMsg("Tatizo la mtandao.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={loading} onClick={sync} className="btn-primary !py-2.5 !text-xs">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        {loading ? "Inasasisha..." : "Sasisha Status Kutoka JAP"}
      </button>
      {msg && <span className="text-xs font-semibold text-emerald-700">{msg}</span>}
    </div>
  );
}
