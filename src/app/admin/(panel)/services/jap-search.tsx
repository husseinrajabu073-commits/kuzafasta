"use client";

import { useState } from "react";
import { Loader2, Search, Check } from "lucide-react";
import { formatNumber, formatTZS } from "@/lib/format";
import { ServiceForm, type ServicePrefill } from "./service-form";
import { FormMessage } from "@/components/form-message";

type JapItem = {
  id: string;
  name: string;
  category: string;
  usdRate: number;
  tzsCost: number;
  min: number;
  max: number;
};

function guessPlatform(text: string) {
  const s = text.toLowerCase();
  if (s.includes("website") || s.includes("traffic")) return "website";
  if (s.includes("tiktok")) return "tiktok";
  if (s.includes("youtube")) return "youtube";
  if (s.includes("facebook")) return "facebook";
  if (s.includes("twitter") || s.includes(" x ")) return "x";
  if (s.includes("telegram")) return "telegram";
  return "instagram";
}

export function JapServiceSearch() {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [items, setItems] = useState<JapItem[]>([]);
  const [picked, setPicked] = useState<ServicePrefill | null>(null);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setLoading(true);
    setError(undefined);
    setPicked(null);
    try {
      const res = await fetch(`/api/admin/smm/services?q=${encodeURIComponent(q.trim())}`);
      const json = (await res.json()) as { items?: JapItem[]; error?: string };
      if (!res.ok) {
        setError(json.error ?? "Imeshindikana kutafuta.");
      } else {
        setItems(json.items ?? []);
      }
    } catch {
      setError("Tatizo la mtandao.");
    } finally {
      setLoading(false);
    }
  }

  function choose(item: JapItem) {
    const suggestedTzs = Math.max(150, Math.ceil((item.tzsCost * 2.2) / 50) * 50);
    setPicked({
      platform: guessPlatform(`${item.category} ${item.name}`),
      name: item.name.slice(0, 80),
      rate_per_1000: suggestedTzs,
      min_quantity: Math.max(1, item.min || 100),
      max_quantity: Math.max(item.min || 100, Math.min(item.max || 100000, 100000000)),
      provider_service_id: item.id,
      description: item.name,
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={search} className="flex flex-wrap gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Andika mfano: YouTube Watch Time, Instagram Followers, TikTok..."
          className="input flex-1 !py-2.5"
        />
        <button type="submit" disabled={loading || q.trim().length < 2} className="btn-primary !py-2.5">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Tafuta JAP
        </button>
      </form>

      <FormMessage error={error} />

      {picked && (
        <div className="neu-inset space-y-3 p-4">
          <div className="text-xs font-bold text-emerald-700">
            Huduma imejazwa tayari (JAP ID #{picked.provider_service_id}) — badilisha jina/bei ikihitajika kisha bofya Ongeza Huduma:
          </div>
          <ServiceForm key={picked.provider_service_id} prefill={picked} />
        </div>
      )}

      {items.length > 0 && (
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
            <div key={item.id} className="neu-sm flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
              <div className="min-w-0 flex-1">
                <div className="font-bold text-slate-950">
                  <span className="mr-1.5 rounded bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-emerald-400">
                    #{item.id}
                  </span>
                  {item.name}
                </div>
                <div className="mt-1 text-slate-500">
                  Gharama JAP: <b className="text-slate-800">${item.usdRate}</b> (~{formatTZS(item.tzsCost)}) · Min {formatNumber(item.min)} – Max {formatNumber(item.max)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => choose(item)}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
              >
                <Check className="h-3.5 w-3.5" /> Chagua
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
