import { Suspense } from "react";
import { Check, X, RefreshCw, AlertTriangle } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import {
  cleanPostgrestToken,
  expandSearchTerms,
  isUuidLike,
  matchesAdminQuery,
} from "@/lib/admin-search";
import { syncPendingGatewayDeposits } from "@/lib/smm-sync";
import { AdminSearchBar } from "@/components/admin-search-bar";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { TxStatusBadge } from "@/components/status-badge";
import { PAYMENT_METHODS } from "@/lib/constants";
import { formatDate, formatTZS } from "@/lib/format";
import { reviewDepositAction, syncGatewayDepositsAction } from "@/app/admin/actions";
import type { Transaction } from "@/lib/types";

export const metadata = { title: "Malipo" };

type AdminDepositRow = Transaction & {
  profiles: { email: string | null; full_name: string | null; phone: string | null } | null;
};

export default function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Malipo (Amana)</h1>
        <p className="mt-1 text-sm text-slate-600">
          Linganisha Transaction ID na SMS/statement yako ya Mobile Money kisha thibitisha au kataa.
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <Deposits searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Deposits({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp?.q ?? "").trim();
  const supabase = await getAdminDb();
  const syncRes = await syncPendingGatewayDeposits(undefined, 8_000).catch(() => ({
    checked: 0,
    credited: 0,
    stuckCutoffMs: 0,
  }));
  const twoMinsAgo = syncRes.stuckCutoffMs;

  const { data } = await supabase
    .from("transactions")
    .select("*, profiles(email, full_name, phone)")
    .eq("type", "deposit")
    .order("status", { ascending: false }) // pending kwanza
    .order("created_at", { ascending: false })
    .limit(500);
  let txs = (data ?? []) as AdminDepositRow[];

  const pendingGateway = txs.filter(
    (t) => t.status === "pending" && (t.method === "pressopay" || t.method === "harakapay"),
  );
  const stuckGateway = pendingGateway.filter(
    (t) => new Date(t.created_at).getTime() <= twoMinsAgo,
  );

  if (q) {
    const seen = new Set(txs.map((t) => t.id));
    const profClauses: string[] = [];
    const txClauses: string[] = [];

    for (const term of expandSearchTerms(q)) {
      const safe = cleanPostgrestToken(term);
      if (!safe) continue;
      profClauses.push(`full_name.ilike.%${safe}%`, `phone.ilike.%${safe}%`, `email.ilike.%${safe}%`);
      txClauses.push(`reference.ilike.%${safe}%`, `phone.ilike.%${safe}%`);
      if (/^\d+$/.test(safe)) txClauses.push(`id.eq.${safe}`);
      if (isUuidLike(safe)) txClauses.push(`user_id.eq.${safe}`);
    }

    if (profClauses.length > 0) {
      const { data: matchedProfiles } = await supabase
        .from("profiles")
        .select("id")
        .or(profClauses.join(","))
        .limit(50);
      const pids = (matchedProfiles ?? []).map((p) => p.id);
      if (pids.length > 0) txClauses.push(`user_id.in.(${pids.join(",")})`);
    }

    if (txClauses.length > 0) {
      const { data: extra } = await supabase
        .from("transactions")
        .select("*, profiles(email, full_name, phone)")
        .eq("type", "deposit")
        .or(txClauses.join(","))
        .order("created_at", { ascending: false })
        .limit(200);
      for (const row of (extra ?? []) as AdminDepositRow[]) {
        if (!seen.has(row.id)) {
          seen.add(row.id);
          txs.push(row);
        }
      }
    }

    txs = txs.filter((t) =>
      matchesAdminQuery(q, [
        t.id,
        t.reference,
        t.phone,
        t.user_id,
        t.method,
        t.profiles?.full_name,
        t.profiles?.phone,
        t.profiles?.email,
      ]),
    );
  }

  return (
    <div className="space-y-4">
      <AdminSearchBar
        initialQuery={q}
        resultCount={txs.length}
        placeholderSw="Tafuta malipo kwa jina, namba ya simu, Transaction ID au ID..."
        placeholderEn="Search payment by name, phone, Transaction ID, or ID..."
      />

      {(pendingGateway.length > 0 || stuckGateway.length > 0) && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${
            stuckGateway.length > 0
              ? "border-rose-300 bg-rose-50 text-rose-950"
              : "border-amber-300 bg-amber-50 text-amber-950"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              {stuckGateway.length > 0 ? (
                <>
                  <strong>Arifa ya Malipo Yaliyochelewa:</strong> Kuna miamala{" "}
                  <strong>{stuckGateway.length}</strong> ya gateway imebaki <i>pending</i> zaidi ya dakika 2
                  (jumla pending: {pendingGateway.length}).
                </>
              ) : (
                <>
                  Kuna miamala <strong>{pendingGateway.length}</strong> ya gateway inayosubiri uthibitisho wa USSD.
                </>
              )}
            </span>
          </div>
          <form action={syncGatewayDepositsAction}>
            <button className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800">
              <RefreshCw className="h-3.5 w-3.5" /> Kagua Gateway Sasa
            </button>
          </form>
        </div>
      )}

      {txs.length === 0 ? (
        <div className="card py-12 text-center text-sm text-slate-500">
          {q ? (
            <Bi
              sw={`Hakuna malipo yanayolingana na "${q}".`}
              en={`No payments matching "${q}".`}
            />
          ) : (
            <Bi sw="Hakuna malipo bado." en="No payments yet." />
          )}
        </div>
      ) : (
        <div className="card overflow-hidden !p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-3">Mtumiaji</th>
              <th className="px-4 py-3">Njia</th>
              <th className="px-4 py-3">Simu</th>
              <th className="px-4 py-3">Transaction ID</th>
              <th className="px-4 py-3">Kiasi</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Tarehe</th>
              <th className="px-4 py-3">Hatua</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70">
            {txs.map((t) => (
              <tr key={t.id} className="hover:bg-white/40">
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-950">{t.profiles?.full_name ?? "-"}</div>
                  <div className="text-xs text-slate-500">{t.profiles?.email}</div>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {t.method === "pressopay"
                    ? "Pressso Pay"
                    : t.method === "harakapay"
                      ? "HarakaPay"
                      : PAYMENT_METHODS.find((m) => m.id === t.method)?.name ?? t.method}
                </td>
                <td className="px-4 py-3 text-slate-600">{t.phone || "-"}</td>
                <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-700">
                  <div>{t.reference}</div>
                  {t.proof_url && (
                    <a href={t.proof_url} target="_blank" rel="noopener noreferrer" className="font-sans text-[11px] font-semibold text-slate-700 underline hover:text-emerald-700">
                      Ona Risiti ↗
                    </a>
                  )}
                </td>
                <td className="px-4 py-3 font-bold text-slate-950">{formatTZS(t.amount)}</td>
                <td className="px-4 py-3"><TxStatusBadge status={t.status} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDate(t.created_at)}</td>
                <td className="px-4 py-3">
                  {t.status === "pending" ? (
                    <div className="flex gap-1.5">
                      <form action={reviewDepositAction}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="approve" value="1" />
                        <button className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">
                          <Check className="h-3.5 w-3.5" /> Thibitisha
                        </button>
                      </form>
                      <form action={reviewDepositAction}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="approve" value="0" />
                        <button className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-200">
                          <X className="h-3.5 w-3.5" /> Kataa
                        </button>
                      </form>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
      )}
    </div>
  );
}
