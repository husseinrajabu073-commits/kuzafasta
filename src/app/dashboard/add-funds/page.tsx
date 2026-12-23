import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { isMobileMoneyTzPhone, normalizeTzPhone } from "@/lib/phone";
import { syncPendingGatewayDeposits } from "@/lib/smm-sync";
import { PageSkeleton } from "@/components/skeleton";
import { TxStatusBadge } from "@/components/status-badge";
import { PAYMENT_METHODS } from "@/lib/constants";
import { formatDate, formatTZS } from "@/lib/format";
import { DepositForm } from "./deposit-form";
import type { Transaction } from "@/lib/types";

export const metadata = { title: "Weka Salio" };

export default function AddFundsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Weka Salio</h1>
        <p className="mt-1 text-sm text-slate-600">Ongeza pesa kwenye wallet yako kwa Mobile Money.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <DepositLoader />
      </Suspense>
    </div>
  );
}

async function DepositLoader() {
  const profile = await requireProfile();
  const [syncRes, { data }] = await Promise.all([
    syncPendingGatewayDeposits(profile.id, 8_000).catch(() => ({
      checked: 0,
      credited: 0,
      stuckCutoffMs: 0,
      recentCutoffMs: 0,
    })),
    (await createClient())
      .from("transactions")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const txs = (data ?? []) as Transaction[];

  const normalizedProfilePhone = normalizeTzPhone(profile.phone ?? "");
  const defaultPhone = isMobileMoneyTzPhone(normalizedProfilePhone) ? normalizedProfilePhone : "";

  const recentPending = txs.find(
    (t) =>
      t.type === "deposit" &&
      t.status === "pending" &&
      t.reference &&
      (t.method === "pressopay" || t.method === "harakapay") &&
      new Date(t.created_at).getTime() >= syncRes.recentCutoffMs,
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

  const typeLabel: Record<string, string> = {
    deposit: "Amana",
    order: "Oda",
    refund: "Marejesho",
    adjustment: "Marekebisho",
  };

  return (
    <>
      <DepositForm initialCheckout={initialCheckout} defaultPhone={defaultPhone} />
      <div>
        <h2 className="mb-3 text-lg font-bold text-slate-950">Historia ya Miamala</h2>
      {txs.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500">Hakuna miamala bado.</div>
      ) : (
        <div className="card overflow-hidden !p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Aina</th>
                  <th className="px-4 py-3">Njia</th>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Kiasi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tarehe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {txs.map((t) => (
                  <tr key={t.id} className="hover:bg-white/40">
                    <td className="px-4 py-3 font-medium text-slate-950">{typeLabel[t.type] ?? t.type}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {t.method === "pressopay"
                        ? "Lipa kwa Simu (Kuu)"
                        : t.method === "harakapay"
                          ? "Lipa kwa Simu (Mbadala)"
                          : PAYMENT_METHODS.find((m) => m.id === t.method)?.name ?? (t.method === "admin" ? "Admin" : "-")}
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
