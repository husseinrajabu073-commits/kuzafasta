"use client";

import { useActionState, useState } from "react";
import {
  ArrowRightLeft,
  Banknote,
  Check,
  Copy,
  Gift,
  ListChecks,
  Loader2,
  Share2,
  Users,
} from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { TxStatusBadge } from "@/components/status-badge";
import { useLanguage } from "@/components/language-provider";
import { formatDate, formatNumber, formatTZS } from "@/lib/format";
import { transferAffiliateAction, withdrawAffiliateAction } from "./actions";
import type { AffiliateCommission, AffiliatePayout } from "@/lib/types";

export function AffiliateClient({
  referralCode,
  affiliateBalance,
  walletBalance,
  defaultPhone,
  referredCount,
  totalEarned,
  commissions,
  payouts,
}: {
  referralCode: string;
  affiliateBalance: number;
  walletBalance: number;
  defaultPhone: string;
  referredCount: number;
  totalEarned: number;
  commissions: AffiliateCommission[];
  payouts: AffiliatePayout[];
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const [copied, setCopied] = useState(false);
  const [transferAmountRaw, setTransferAmountRaw] = useState("");
  const [withdrawAmountRaw, setWithdrawAmountRaw] = useState("");

  const transferNum = Number(transferAmountRaw || 0);
  const withdrawNum = Number(withdrawAmountRaw || 0);
  const transferInsufficient = transferAmountRaw.trim() !== "" && transferNum > affiliateBalance;
  const withdrawInsufficient = withdrawAmountRaw.trim() !== "" && withdrawNum > affiliateBalance;

  const [transferState, transferAction, transferring] = useActionState(
    transferAffiliateAction,
    null,
  );
  const [withdrawState, withdrawAction, withdrawing] = useActionState(
    withdrawAffiliateAction,
    null,
  );

  const referralUrl = `https://kuzafasta.vercel.app/?ref=${encodeURIComponent(referralCode)}`;

  async function copyLink() {
    await navigator.clipboard.writeText(referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {/* 1. Referral Link + Separate Commission Balance */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-4 lg:col-span-2">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <Share2 className="h-5 w-5" />
            </span>
            <div>
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                {isEn ? "5% Commission • Lifetime" : "Kamisheni 5% • Oda Zote (Lifetime)"}
              </span>
              <h2 className="mt-1 text-base font-extrabold text-slate-950">
                {isEn ? "Share Your Affiliate Link" : "Shiriki Link Yako ya Mwaliko"}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                {isEn
                  ? "Anyone who signs up using your link earns you 5% commission on every completed order they place — forever!"
                  : "Kila mteja atakayejisajili kupitia link yako na kununua huduma, unapata kamisheni ya 5% kila oda yake inapokamilika — maisha yote!"}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="label !mb-0">
              {isEn ? "Your Referral Link" : "Link Yako ya Kutangaza"}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="neu-inset min-w-0 flex-1 truncate px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-900 sm:text-sm">
                {referralUrl}
              </div>
              <button
                type="button"
                onClick={() => void copyLink()}
                className="btn-primary !px-4 !py-2.5 text-xs"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? (isEn ? "Copied" : "Imenakiliwa") : isEn ? "Copy Link" : "Nakili Link"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <MiniStat
              icon={Users}
              label={isEn ? "Referred Users" : "Walioalikwa"}
              value={formatNumber(referredCount)}
            />
            <MiniStat
              icon={ListChecks}
              label={isEn ? "Paid Orders" : "Oda Zilizokamilika"}
              value={formatNumber(commissions.length)}
            />
            <MiniStat
              icon={Gift}
              label={isEn ? "Total Earned" : "Jumla Uliyopata"}
              value={formatTZS(totalEarned)}
            />
          </div>
        </div>

        {/* Salio Tofauti la Kamisheni */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-slate-950 p-6 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-500/20 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Gift className="h-4 w-4" />
              {isEn ? "Commission Balance (Separate)" : "Salio la Kamisheni (Binafsi)"}
            </div>
            <div className="mt-2 text-3xl font-black tracking-tight text-white tabular-nums">
              {formatTZS(affiliateBalance)}
            </div>
            <p className="mt-2 text-xs text-slate-300">
              {isEn
                ? "Separate from your main Kuzafasta Wallet balance so your affiliate earnings stay clear."
                : "Hili ni salio la kamisheni zako pekee, likiwa limetenganishwa na Wallet yako kuu."}
            </p>
          </div>
          <div className="relative mt-4 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-slate-300">
            {isEn ? "Main Wallet Balance:" : "Salio la Wallet Kuu:"}{" "}
            <strong className="font-bold text-white">{formatTZS(walletBalance)}</strong>
          </div>
        </div>
      </div>

      {/* 2. Vitendo vya Salio la Kamisheni: Hamishia Wallet AU Omba Kutoa kupitia Admin */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Form 1: Hamishia kwenye Wallet ya Kuzafasta */}
        <form action={transferAction} autoComplete="off" className="card space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-700">
              <ArrowRightLeft className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                {isEn ? "Transfer to Kuzafasta Wallet" : "Hamishia Kwenye Wallet Yako"}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? "Instant transfer (Min TZS 500) to buy followers, likes or views."
                  : "Uhamisho wa papo hapo (kuanzia TZS 500) ili utumie kuweka oda."}
              </p>
            </div>
          </div>

          <div>
            <label className="label" htmlFor="transfer-amount">
              {isEn ? "Amount to Transfer (TZS)" : "Kiasi cha Kuhamisha (TZS)"}
            </label>
            <input
              id="transfer-amount"
              name="transfer_tzs"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              required
              value={transferAmountRaw}
              onChange={(e) => setTransferAmountRaw(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder={isEn ? "Type amount..." : "Andika kiasi..."}
              className="input"
            />
            {transferInsufficient && (
              <p className="mt-1.5 text-xs font-bold text-rose-600">
                {isEn
                  ? `Insufficient commission balance! Available: ${formatTZS(affiliateBalance)}.`
                  : `Huna salio la kutosha! Salio lako la kamisheni ni ${formatTZS(affiliateBalance)}.`}
              </p>
            )}
          </div>

          <FormMessage error={transferState?.error} message={transferState?.message} />

          <button
            type="submit"
            disabled={transferring || affiliateBalance < 500 || transferNum < 500 || transferInsufficient}
            className="btn-primary w-full"
          >
            {transferring ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}
            {transferring
              ? isEn ? "Transferring..." : "Inahamisha..."
              : isEn ? "Transfer to Main Wallet" : "Hamishia Kwenye Wallet"}
          </button>
        </form>

        {/* Form 2: Omba Kutoa Pesa kupitia Admin */}
        <form action={withdrawAction} autoComplete="off" className="card space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <Banknote className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-slate-950">
                {isEn ? "Withdraw via Admin (Mobile Money)" : "Omba Kutoa Pesa (Kupitia Admin)"}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? "Minimum TZS 10,000. Only verified balances can submit a payout request."
                  : "Kuanzia TZS 10,000. Admin anapokea waliotoa wenye salio halisi pekee."}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="withdraw-amount">
                {isEn ? "Amount (TZS)" : "Kiasi (TZS)"}
              </label>
              <input
                id="withdraw-amount"
                name="withdraw_tzs"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                required
                value={withdrawAmountRaw}
                onChange={(e) => setWithdrawAmountRaw(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder={isEn ? "Type amount..." : "Andika kiasi..."}
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="withdraw-phone">
                {isEn ? "Mobile Money Number" : "Namba ya Kupokea Pesa"}
              </label>
              <input
                id="withdraw-phone"
                name="phone"
                type="tel"
                autoComplete="off"
                required
                defaultValue={defaultPhone}
                placeholder="0712345678"
                className="input"
              />
            </div>
          </div>

          {withdrawInsufficient && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
              {isEn
                ? `Insufficient balance! Your commission balance is ${formatTZS(affiliateBalance)}.`
                : `Huna salio la kutosha! Salio lako la kamisheni ni ${formatTZS(affiliateBalance)}.`}
            </div>
          )}

          <FormMessage error={withdrawState?.error} message={withdrawState?.message} />

          <button
            type="submit"
            disabled={withdrawing || affiliateBalance < 10000 || withdrawNum < 10000 || withdrawInsufficient}
            className="btn-ghost w-full border border-slate-300 font-bold"
          >
            {withdrawing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}
            {withdrawing
              ? isEn ? "Sending request..." : "Inatuma ombi..."
              : isEn ? "Request Payout via Admin" : "Tuma Ombi la Kutoa Pesa"}
          </button>
        </form>
      </div>

      {/* 3. Historia ya Kamisheni & Historia ya Kutoa / Kuhamisha */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-base font-extrabold text-slate-950">
            {isEn ? "Commission History (5%)" : "Historia ya Kamisheni (5%)"}
          </h3>
          {commissions.length === 0 ? (
            <div className="card py-10 text-center text-xs text-slate-500">
              {isEn
                ? "No commissions earned yet. Share your link to start earning!"
                : "Bado hujapata kamisheni. Shiriki link yako uanze kuvuna 5%!"}
            </div>
          ) : (
            <div className="card overflow-hidden !p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200/80 bg-[#e5ebf2] uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="px-4 py-3">{isEn ? "Order" : "Oda"}</th>
                      <th className="px-4 py-3">{isEn ? "Order Value" : "Thamani"}</th>
                      <th className="px-4 py-3">{isEn ? "Earned (5%)" : "Kamisheni"}</th>
                      <th className="px-4 py-3">{isEn ? "Date" : "Tarehe"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70">
                    {commissions.map((c) => (
                      <tr key={c.id} className="hover:bg-white/40">
                        <td className="px-4 py-3 font-mono text-slate-600">#{c.order_id}</td>
                        <td className="px-4 py-3 text-slate-700">{formatTZS(c.order_cost)}</td>
                        <td className="px-4 py-3 font-bold text-emerald-700">+{formatTZS(c.amount)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(c.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-base font-extrabold text-slate-950">
            {isEn ? "Transfers & Withdrawals" : "Historia ya Kuhamisha & Kutoa Pesa"}
          </h3>
          {payouts.length === 0 ? (
            <div className="card py-10 text-center text-xs text-slate-500">
              {isEn ? "No transfers or withdrawal requests yet." : "Hakuna historia ya kutoa au kuhamisha bado."}
            </div>
          ) : (
            <div className="card overflow-hidden !p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200/80 bg-[#e5ebf2] uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="px-4 py-3">{isEn ? "Action" : "Hatua"}</th>
                      <th className="px-4 py-3">{isEn ? "Amount" : "Kiasi"}</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">{isEn ? "Date" : "Tarehe"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70">
                    {payouts.map((p) => (
                      <tr key={p.id} className="hover:bg-white/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {p.type === "transfer"
                              ? isEn ? "To Wallet" : "Kwenda Wallet"
                              : isEn ? `Cash (${p.phone ?? "-"})` : `Simu (${p.phone ?? "-"})`}
                          </div>
                          {p.note && <div className="text-[11px] text-slate-500">{p.note}</div>}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-950">{formatTZS(p.amount)}</td>
                        <td className="px-4 py-3"><TxStatusBadge status={p.status} /></td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(p.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: string;
}) {
  return (
    <div className="neu-inset rounded-xl p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
        <Icon className="h-3.5 w-3.5 text-emerald-600" />
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 text-base font-extrabold text-slate-950 sm:text-lg">{value}</div>
    </div>
  );
}
