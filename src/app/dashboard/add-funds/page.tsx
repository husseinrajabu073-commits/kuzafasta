import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { isMobileMoneyTzPhone, normalizeTzPhone } from "@/lib/phone";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { TxStatusBadge } from "@/components/status-badge";
import { PAYMENT_METHODS } from "@/lib/constants";
import { formatDate, formatTZS } from "@/lib/format";
import { DepositForm } from "./deposit-form";
import type { Transaction } from "@/lib/types";

export const metadata = { title: "Weka Salio" };

function fifteenMinsAgoMs() {
  return Date.now() - 15 * 60_000;
}

export default function AddFundsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Weka Salio" en="Add Funds" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Ongeza pesa kwenye wallet yako kwa Mobile Money."
            en="Top up your wallet using Mobile Money."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <DepositLoader />
      </Suspense>
    </div>
  );
}

async function DepositLoader() {
  const profile = await requireProfile();
  const recentCutoffMs = fifteenMinsAgoMs();
  const { data } = await (await createClient())
    .from("transactions")
    .select("*")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(50);
  const txs = (data ?? []) as Transaction[];

  const normalizedProfilePhone = normalizeTzPhone(profile.phone ?? "");
  const defaultPhone = isMobileMoneyTzPhone(normalizedProfilePhone) ? normalizedProfilePhone : "";

  const latestCompletedGateway = txs.find(
    (t) =>
      t.type === "deposit" &&
      t.status === "completed" &&
      (t.method === "pressopay" || t.method === "harakapay"),
  );
  const completedCutoffMs = latestCompletedGateway
    ? new Date(latestCompletedGateway.created_at).getTime() + 2 * 60_000
    : 0;

  const recentPending = txs.find(
    (t) =>
      t.type === "deposit" &&
      t.status === "pending" &&
      t.reference &&
      (t.method === "pressopay" || t.method === "harakapay") &&
      new Date(t.created_at).getTime() >= recentCutoffMs &&
      new Date(t.created_at).getTime() > completedCutoffMs,
  );

  const initialCheckout = recentPending?.reference
    ? {
        reference: recentPending.reference,
        status: "PENDING" as const,
        checkoutUrl: null,
        statusUrl:
          recentPending.method === "harakapay"
            ? "/api/payments/harakapay/status"
            : "/api/payments/pressopay/status",
        amount: Number(recentPending.amount),
        phone: recentPending.phone ?? "",
      }
    : null;

  const typeLabel: Record<string, { sw: string; en: string }> = {
    deposit: { sw: "Amana", en: "Deposit" },
    order: { sw: "Oda", en: "Order" },
    refund: { sw: "Marejesho", en: "Refund" },
    adjustment: { sw: "Marekebisho", en: "Adjustment" },
  };

  return (
    <>
      <DepositForm initialCheckout={initialCheckout} defaultPhone={defaultPhone} />
      <div>
        <h2 className="mb-3 text-lg font-bold text-slate-950">
          <Bi sw="Historia ya Miamala" en="Transaction History" />
        </h2>
      {txs.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500">
          <Bi sw="Hakuna miamala bado." en="No transactions yet." />
        </div>
      ) : (
        <div className="card overflow-hidden !p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3"><Bi sw="Aina" en="Type" /></th>
                  <th className="px-4 py-3"><Bi sw="Njia" en="Method" /></th>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3"><Bi sw="Kiasi" en="Amount" /></th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3"><Bi sw="Tarehe" en="Date" /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {txs.map((t) => (
                  <tr key={t.id} className="hover:bg-white/40">
                    <td className="px-4 py-3 font-medium text-slate-950">
                      {typeLabel[t.type] ? <Bi sw={typeLabel[t.type].sw} en={typeLabel[t.type].en} /> : t.type}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {t.method === "pressopay" ? (
                        <Bi sw="Lipa kwa Simu (Kuu)" en="Mobile Money (Primary)" />
                      ) : t.method === "harakapay" ? (
                        <Bi sw="Lipa kwa Simu (Mbadala)" en="Mobile Money (Backup)" />
                      ) : t.method === "child_panel" ? (
                        "Child Panel"
                      ) : (
                        PAYMENT_METHODS.find((m) => m.id === t.method)?.name ?? (t.method === "admin" ? "Admin" : "-")
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{t.reference ?? (t.order_id ? `Oda #${t.order_id}` : "-")}</td>
                    <td className={`px-4 py-3 font-bold ${Number(t.amount) >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      {Number(t.amount) >= 0 ? "+" : ""}
                      {formatTZS(t.amount)}
                    </td>
                    <td className="px-4 py-3"><TxStatusBadge status={t.status} /></td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDate(t.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
    </>
  );
}
