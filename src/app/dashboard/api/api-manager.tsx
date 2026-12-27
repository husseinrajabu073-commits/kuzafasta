"use client";

import Link from "next/link";
import { useActionState, useState, useSyncExternalStore } from "react";
import {
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  PlusCircle,
  RefreshCw,
  Trash2,
  Wallet,
} from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { PlatformIcon } from "@/components/platform-icon";
import { useLanguage } from "@/components/language-provider";
import { formatDate, formatNumber, formatTZS } from "@/lib/format";
import { apiKeyFormAction, type ApiKeyFormState } from "./actions";

type ApiServiceRow = {
  id: number;
  platform: string;
  name: string;
  retail_rate_per_1000: number;
  api_rate_per_1000: number;
  discount_pct: number;
  min_quantity: number;
  max_quantity: number;
};

const DEFAULT_ORIGIN = "https://kuzafasta.onrender.com";

export function ApiManager({
  initialBalance,
  initialHasKey,
  initialApiKey,
  initialMaskedKey,
  initialCreatedAt,
  services,
}: {
  initialBalance: number;
  initialHasKey: boolean;
  initialApiKey: string | null;
  initialMaskedKey: string | null;
  initialCreatedAt: string | null;
  services: ApiServiceRow[];
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const initialState: ApiKeyFormState = {
    hasKey: initialHasKey,
    apiKey: initialApiKey,
    maskedKey: initialMaskedKey,
    createdAt: initialCreatedAt,
  };
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => DEFAULT_ORIGIN,
  );
  const apiUrl = `${origin}/api/v2`;
  const [state, action, pending] = useActionState(apiKeyFormAction, initialState);
  const [showKey, setShowKey] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyText(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  }

  const displayKeyForSnippet = state.apiKey || "WEKA_API_KEY_YAKO_HAPA";

  return (
    <div className="space-y-6">
      {/* 1. Maelezo ya Reseller & Salio */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-3 lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <Code2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-950">
                {isEn ? "Resell Kuzafasta Services on Your Website" : "Uza Huduma za Kuzafasta Kwenye Website Yako"}
              </h2>
              <p className="text-xs text-slate-500">SMM Provider API v2 (JSON & Form URL-Encoded)</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            {isEn
              ? "Connect your website or SMM panel to Kuzafasta as your main provider. Sell at your own prices; every customer order is automatically forwarded here and deducted from your Kuzafasta wallet."
              : "Unganisha tovuti yako au SMM panel yako na Kuzafasta kama provider wako mkuu. Uza kwa bei zako mwenyewe kwa wateja wako; kila wanapoagiza kwako, oda inatumwa hapa moja kwa moja na kulipwa kwa salio la wallet yako ya Kuzafasta."}
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Wallet className="h-4 w-4 text-emerald-400" /> {isEn ? "Your API Balance (Funds)" : "Salio Lako la API (Mtaji)"}
            </div>
            <div className="mt-2 text-2xl font-extrabold text-white">
              {formatTZS(initialBalance)}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {isEn ? "Keep your wallet funded so reseller orders never fail." : "Weka salio kwenye wallet ili oda za wateja wako zisikwame."}
            </p>
          </div>
          <Link
            href="/dashboard/add-funds"
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            <PlusCircle className="h-4 w-4" /> {isEn ? "Add Funds / Package" : "Weka Salio / Kifurushi"}
          </Link>
        </div>
      </div>

      {/* 2. API URL & API Key */}
      <div className="card space-y-5">
        <div>
          <label className="label">API URL (Endpoint)</label>
          <div className="flex flex-wrap items-center gap-2">
            <div className="neu-inset flex-1 truncate px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-800 sm:text-sm">
              {apiUrl}
            </div>
            <button
              type="button"
              onClick={() => void copyText("url", apiUrl)}
              className="btn-ghost !px-4 !py-2.5 text-xs"
            >
              {copiedId === "url" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copiedId === "url" ? "Imenakiliwa" : "Nakili URL"}
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="label !mb-0 flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-emerald-600" /> API Key Yako ya Siri
            </label>
            {state.createdAt && (
              <span className="text-xs text-slate-500">Iliundwa: {formatDate(state.createdAt)}</span>
            )}
          </div>

          {state.hasKey ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="neu-inset min-w-0 flex-1 truncate px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-900 sm:text-sm">
                {showKey && state.apiKey ? state.apiKey : state.maskedKey || "kf_••••••••••••••••"}
              </div>
              {state.apiKey && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? "Ficha API Key" : "Onyesha API Key"}
                    className="btn-ghost !px-3 !py-2.5 text-xs"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText("key", state.apiKey!)}
                    className="btn-ghost !px-4 !py-2.5 text-xs"
                  >
                    {copiedId === "key" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    {copiedId === "key" ? "Imenakiliwa" : "Nakili Key"}
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white/50 px-4 py-3 text-xs text-slate-600">
              Bado hujatengeneza API Key. Bonyeza kitufe hapo chini kuunda API Key yako ya kuanza kupokea oda kutoka website yako.
            </div>
          )}

          <FormMessage error={state.error} message={state.message} />

          <div className="flex flex-wrap items-center gap-3">
            <form action={action}>
              <input type="hidden" name="intent" value="generate" />
              <button type="submit" disabled={pending} className="btn-primary text-xs sm:text-sm">
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {state.hasKey ? "Tengeneza Key Mpya" : "Tengeneza API Key"}
              </button>
            </form>

            {state.hasKey && (
              <form action={action}>
                <input type="hidden" name="intent" value="revoke" />
                <button
                  type="submit"
                  disabled={pending}
                  className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                >
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Futa Key
                </button>
              </form>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Usimpe mtu yeyote API Key yako. Mtu akiwa na API Key hii anaweza kuweka oda akitumia salio la akaunti yako.
          </p>
        </div>
      </div>

      {/* 3. Maelekezo ya API (Standard SMM v2 Actions) */}
      <div className="card space-y-5">
        <div>
          <h2 className="text-base font-extrabold text-slate-950">Maelekezo ya Kuunganisha (`POST` / `GET`)</h2>
          <p className="mt-1 text-xs text-slate-600">
            Inakubali `application/json`, `application/x-www-form-urlencoded`, na `multipart/form-data` kwenye {apiUrl} — inafanya kazi moja kwa moja na PerfectPanel, Child Panel, PHP, Node.js na Python.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white/60 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              1. Angalia Salio (`balance`)
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3 text-[11px] text-emerald-300">
{`POST ${apiUrl}
{
  "key": "${displayKeyForSnippet}",
  "action": "balance"
}`}
            </pre>
            <div className="text-[11px] text-slate-500">
              Jibu: <code>{`{"balance": "50000.00", "currency": "TZS"}`}</code>
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white/60 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              2. Orodha ya Huduma (`services`)
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3 text-[11px] text-emerald-300">
{`POST ${apiUrl}
{
  "key": "${displayKeyForSnippet}",
  "action": "services"
}`}
            </pre>
            <div className="text-[11px] text-slate-500">
              Inarudisha kila huduma (`service`, `name`, `category`, `rate` kwa TZS/1,000, `min`, `max`).
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white/60 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              3. Tuma Oda Mpya (`add`)
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3 text-[11px] text-emerald-300">
{`POST ${apiUrl}
{
  "key": "${displayKeyForSnippet}",
  "action": "add",
  "service": 1,
  "link": "https://instagram.com/username",
  "quantity": 1000
}`}
            </pre>
            <div className="text-[11px] text-slate-500">
              Jibu: <code>{`{"order": 125}`}</code> (au <code>{`{"error": "Not enough funds on balance"}`}</code>).
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white/60 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              4. Kagua Hali ya Oda (`status`)
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3 text-[11px] text-emerald-300">
{`POST ${apiUrl}
{
  "key": "${displayKeyForSnippet}",
  "action": "status",
  "order": 125
}`}
            </pre>
            <div className="text-[11px] text-slate-500">
              Au tumia <code>{`"orders": "125,126"`}</code> kukagua oda nyingi kwa pamoja.
            </div>
          </div>
        </div>
      </div>

      {/* 4. Jedwali la Service IDs */}
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-slate-950">
            {isEn ? "Service IDs & Special API Pricing" : "Orodha ya Service IDs & Bei Maalum za API"}
          </h2>
          <p className="text-xs text-slate-500">
            {isEn
              ? "API prices include a reseller discount compared to retail frontend prices and auto-sync with provider market rates."
              : "Bei za API zina punguzo maalum ukilinganisha na bei ya kawaida ya mteja wa mbele, na husasishwa kiotomatiki kulingana na soko."}
          </p>
        </div>
        <div className="card overflow-hidden !p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Service ID</th>
                  <th className="px-4 py-3">{isEn ? "Service" : "Huduma"}</th>
                  <th className="px-4 py-3">{isEn ? "Retail Price (Front)" : "Bei ya Mteja (Front)"}</th>
                  <th className="px-4 py-3">{isEn ? "Your API Price / 1,000" : "Bei Yako ya API / 1,000"}</th>
                  <th className="px-4 py-3">Min - Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {services.map((s) => (
                  <tr key={s.id} className="hover:bg-white/40">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-950">#{s.id}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <PlatformIcon platform={s.platform} className="h-6 w-6 rounded-md" />
                        <span className="font-medium text-slate-900">{s.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      <span className={s.discount_pct > 0 ? "line-through" : ""}>
                        {formatTZS(s.retail_rate_per_1000)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-emerald-700">{formatTZS(s.api_rate_per_1000)}</span>
                        {s.discount_pct > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            -{Math.round(s.discount_pct)}%
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatNumber(s.min_quantity)} - {formatNumber(s.max_quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
