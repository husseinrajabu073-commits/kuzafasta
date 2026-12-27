"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  Check,
  Copy,
  Globe,
  Loader2,
  RefreshCw,
  Server,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { useLanguage } from "@/components/language-provider";
import {
  CHILD_PANEL_CURRENCIES,
  CHILD_PANEL_MONTHLY_TZS,
  CHILD_PANEL_NAMESERVERS,
  CHILD_PANEL_STATUS_MAP,
} from "@/lib/child-panels";
import { formatDate, formatTZS } from "@/lib/format";
import type { ActionState, ChildPanel } from "@/lib/types";
import { orderChildPanelAction, renewChildPanelAction } from "./actions";

const initialState: ActionState = null;

export function ChildPanelClient({
  balance,
  panels,
  setupMissing,
}: {
  balance: number;
  panels: ChildPanel[];
  setupMissing?: boolean;
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";

  const [orderState, orderAction, ordering] = useActionState(orderChildPanelAction, initialState);
  const [renewState, renewAction, renewing] = useActionState(renewChildPanelAction, initialState);
  const [copiedNs, setCopiedNs] = useState<string | null>(null);

  const canAfford = balance >= CHILD_PANEL_MONTHLY_TZS;

  async function copyNs(ns: string) {
    await navigator.clipboard.writeText(ns);
    setCopiedNs(ns);
    setTimeout(() => setCopiedNs((prev) => (prev === ns ? null : prev)), 2000);
  }

  return (
    <div className="space-y-6">
      {setupMissing && (
        <div className="card border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          {isEn
            ? "Child Panel database table is not initialized yet. Ask Admin to run Section 10 of schema.sql."
            : "Jedwali la Child Panel bado halijaanzishwa kwenye Supabase. Tafadhali wasiliana na Admin."}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Order Form */}
        <div className="card space-y-5 lg:col-span-2">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-950">
                {isEn
                  ? "Order Your Own Child Panel Under Kuzafasta"
                  : "Agiza Child Panel Yako Chini ya Kuzafasta"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                {isEn
                  ? "Launch your own SMM website with your domain name, sell services at your own prices, and fulfill all orders directly from Kuzafasta."
                  : "Miliki tovuti yako binafsi ya SMM kwa jina lako la domain, weka bei zako mwenyewe kwa wateja wako, na oda zote zipitie chini ya Kuzafasta."}
              </p>
            </div>
          </div>

          {!canAfford && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <span>
                {isEn
                  ? `Your wallet balance (${formatTZS(balance)}) is below the monthly fee of ${formatTZS(CHILD_PANEL_MONTHLY_TZS)}.`
                  : `Salio lako la sasa (${formatTZS(balance)}) halitoshi kulipia ada ya mwezi (${formatTZS(CHILD_PANEL_MONTHLY_TZS)}).`}
              </span>
              <Link href="/dashboard/add-funds" className="btn-primary !px-3.5 !py-1.5 !text-xs">
                <Wallet className="h-3.5 w-3.5" /> {isEn ? "Add Funds" : "Weka Salio"}
              </Link>
            </div>
          )}

          <form action={orderAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="cp_domain">
                  {isEn ? "Your Domain Name" : "Jina la Domain Yako"}
                </label>
                <input
                  id="cp_domain"
                  name="domain"
                  required
                  placeholder="mfano: boosttz.com"
                  className="input"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  {isEn
                    ? "Enter domain only without https:// (e.g. mypanel.com)."
                    : "Andika jina la domain pekee bila https:// (mfano: duka-lako.com)."}
                </p>
              </div>

              <div>
                <label className="label" htmlFor="cp_currency">
                  {isEn ? "Panel Currency" : "Sarafu ya Panel Yako"}
                </label>
                <select id="cp_currency" name="currency" defaultValue="TZS" className="input">
                  {CHILD_PANEL_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="cp_username">
                  {isEn ? "Admin Username" : "Jina la Admin (Username)"}
                </label>
                <input
                  id="cp_username"
                  name="admin_username"
                  required
                  minLength={3}
                  maxLength={40}
                  placeholder="admin_duka"
                  className="input"
                />
              </div>

              <div>
                <label className="label" htmlFor="cp_password">
                  {isEn ? "Admin Password" : "Nenosiri la Admin"}
                </label>
                <input
                  id="cp_password"
                  name="admin_password"
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••"
                  className="input"
                />
              </div>

              <div>
                <label className="label" htmlFor="cp_confirm">
                  {isEn ? "Confirm Password" : "Thibitisha Nenosiri"}
                </label>
                <input
                  id="cp_confirm"
                  name="confirm_password"
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••"
                  className="input"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#e5ebf2]/70 p-3.5 text-xs text-slate-700">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <label className="flex cursor-pointer items-start gap-2.5 leading-relaxed">
                  <input
                    type="checkbox"
                    name="confirm_terms"
                    required
                    className="mt-1 h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>
                    {isEn
                      ? `I confirm ${formatTZS(CHILD_PANEL_MONTHLY_TZS)}/month will be deducted from my Kuzafasta wallet immediately and cannot be refunded once submitted.`
                      : `Nakubali ${formatTZS(CHILD_PANEL_MONTHLY_TZS)} kwa mwezi ikatwe moja kwa moja kwenye wallet yangu ya Kuzafasta sasa na haina urejeshaji (No Refund).`}
                  </span>
                </label>
              </div>
            </div>

            <FormMessage error={orderState?.error} message={orderState?.message} />

            <button
              type="submit"
              disabled={ordering || !canAfford || setupMissing}
              className="btn-primary w-full"
            >
              {ordering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
              {ordering
                ? isEn
                  ? "Submitting order..."
                  : "Inatuma ombi..."
                : isEn
                  ? `Submit Child Panel Order (${formatTZS(CHILD_PANEL_MONTHLY_TZS)}/mo)`
                  : `Agiza Child Panel (${formatTZS(CHILD_PANEL_MONTHLY_TZS)} / mwezi)`}
            </button>
          </form>
        </div>

        {/* Info & DNS Setup Card */}
        <div className="space-y-4">
          <div className="flex flex-col justify-between rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                {isEn ? "Monthly Plan Under Kuzafasta" : "Kifurushi cha Mwezi • Chini ya Kuzafasta"}
              </div>
              <div className="mt-1 text-3xl font-extrabold">{formatTZS(CHILD_PANEL_MONTHLY_TZS)}</div>
              <div className="text-xs text-slate-400">
                {isEn ? "Per 30 days • Renewed from wallet" : "Kwa siku 30 • Inalipiwa kwa wallet"}
              </div>
              <div className="mt-4 space-y-2 border-t border-slate-800 pt-3 text-xs text-slate-300">
                <div>• {isEn ? "Full panel branded with your domain" : "Website kamili yenye jina la domain yako"}</div>
                <div>• {isEn ? "Connected directly to Kuzafasta services" : "Imeunganishwa moja kwa moja na huduma za Kuzafasta"}</div>
                <div>• {isEn ? "Set your own retail profit prices" : "Weka bei zako mwenyewe na upate faida"}</div>
                <div>• {isEn ? "Current wallet:" : "Salio lako:"} <b className="text-emerald-400">{formatTZS(balance)}</b></div>
              </div>
            </div>
            <Link
              href="/dashboard/api"
              className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              {isEn ? "View Your Reseller API Key ->" : "Angalia Reseller API Key Yako ->"}
            </Link>
          </div>

          <div className="card space-y-3">
            <div className="flex items-center gap-2 font-bold text-slate-950">
              <Server className="h-4 w-4 text-emerald-600" />
              <span className="text-sm">{isEn ? "Domain Nameservers (DNS)" : "Nameservers za Domain"}</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              {isEn
                ? "Point your domain registrar (Namecheap, Hostinger, etc.) to these Nameservers so Admin can connect your Child Panel:"
                : "Kwenye akaunti uliponunua domain yako (Namecheap, Hostinger n.k.), weka Nameservers hizi ili Admin aunganishe panel yako:"}
            </p>
            <div className="space-y-2">
              {CHILD_PANEL_NAMESERVERS.map((ns) => (
                <div
                  key={ns}
                  className="flex items-center justify-between rounded-xl bg-[#e5ebf2]/80 px-3 py-2 font-mono text-xs font-semibold text-slate-800"
                >
                  <span>{ns}</span>
                  <button
                    type="button"
                    onClick={() => void copyNs(ns)}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm hover:text-emerald-700"
                  >
                    {copiedNs === ns ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedNs === ns ? "Copied" : "Copy"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* User's Child Panels List */}
      <div className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-950">
          {isEn ? `Your Child Panels (${panels.length})` : `Child Panels Zako (${panels.length})`}
        </h2>

        <FormMessage error={renewState?.error} message={renewState?.message} />

        {panels.length === 0 ? (
          <div className="card py-10 text-center text-sm text-slate-500">
            {isEn
              ? "You have not ordered any Child Panel yet. Use the form above to launch yours."
              : "Bado hujaagiza Child Panel yoyote. Tumia fomu hapo juu kuanzisha tovuti yako."}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {panels.map((p) => {
              const st = CHILD_PANEL_STATUS_MAP[p.status];
              return (
                <div key={p.id} className="card space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-950 px-2 py-0.5 font-mono text-xs font-bold text-emerald-400">
                          #{p.id}
                        </span>
                        <span className="text-base font-extrabold text-slate-950">{p.domain}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Admin: <b className="text-slate-700">{p.admin_username}</b> · Sarafu:{" "}
                        <b className="text-slate-700">{p.currency}</b>
                      </div>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${st.cls}`}>
                      {isEn ? st.en : st.sw}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#e5ebf2]/70 p-3 text-xs">
                    <div>
                      <div className="text-slate-500">{isEn ? "Monthly Fee" : "Ada ya Mwezi"}</div>
                      <div className="font-bold text-slate-900">{formatTZS(p.monthly_price)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{isEn ? "Expires On" : "Muda Unaisha"}</div>
                      <div className="font-bold text-slate-900">
                        {p.expires_at ? formatDate(p.expires_at) : isEn ? "After activation" : "Baada ya kuwashwa"}
                      </div>
                    </div>
                  </div>

                  {p.admin_note && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                      <b className="font-bold">{isEn ? "Admin Note:" : "Maelezo ya Admin:"}</b>{" "}
                      {p.admin_note}
                    </div>
                  )}

                  {(p.status === "active" || p.status === "suspended") && (
                    <form action={renewAction} className="pt-1">
                      <input type="hidden" name="panel_id" value={p.id} />
                      <button
                        type="submit"
                        disabled={renewing || !canAfford}
                        className="btn-ghost w-full !py-2 !text-xs"
                      >
                        {renewing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        {isEn
                          ? `Renew +30 Days (${formatTZS(p.monthly_price)})`
                          : `Ongeza Mwezi (+Siku 30 • ${formatTZS(p.monthly_price)})`}
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
