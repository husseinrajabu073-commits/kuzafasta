import { Suspense } from "react";
import { Banknote, Check, X } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { matchesAdminQuery } from "@/lib/admin-search";
import { reviewAffiliatePayoutAction } from "@/app/admin/actions";
import { AdminSearchBar } from "@/components/admin-search-bar";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { TxStatusBadge } from "@/components/status-badge";
import { formatDate, formatTZS } from "@/lib/format";
import type { AffiliatePayout } from "@/lib/types";

export const metadata = { title: "Alika & Pata 5%" };

export default function AdminAffiliatesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Alika & Pata 5%" en="Affiliate (5%)" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Ona salio unalodaiwa na waliotoa pesa kwenda simu."
            en="View total affiliate balance owed and mobile money payout requests."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <AffiliatesLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AffiliatesLoader({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp?.q ?? "").trim();
  const db = await getAdminDb();

  const [{ data: payoutRows }, { data: balRows }] = await Promise.all([
    db
      .from("affiliate_payouts")
      .select("*, profiles(full_name, email, phone)")
      .eq("type", "withdraw")
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("profiles")
      .select("affiliate_balance")
      .gt("affiliate_balance", 0),
  ]);

  const allPayouts = (payoutRows ?? []) as (AffiliatePayout & {
    profiles: { full_name: string | null; email: string | null; phone: string | null } | null;
  })[];

  const filteredPayouts = q
    ? allPayouts.filter((p) =>
        matchesAdminQuery(q, [
          p.id,
          p.user_id,
          p.phone,
          p.note,
          p.profiles?.full_name,
          p.profiles?.email,
          p.profiles?.phone,
        ]),
      )
    : allPayouts;

  const awaitingSend = filteredPayouts.filter((p) => p.status === "pending");
  const completedPayouts = filteredPayouts.filter((p) => p.status !== "pending");

  const totalHeldBalances = (balRows ?? []).reduce(
    (s, r) => s + Number(r.affiliate_balance ?? 0),
    0,
  );
  const totalPendingWithdraws = allPayouts
    .filter((p) => p.status === "pending")
    .reduce((s, p) => s + Number(p.amount), 0);
  const totalLiability = totalHeldBalances + totalPendingWithdraws;

  return (
    <div className="space-y-8">
      <AdminSearchBar
        initialQuery={q}
        resultCount={filteredPayouts.length}
        placeholderSw="Tafuta kwa jina, namba ya simu, email au ID..."
        placeholderEn="Search by name, phone number, email, or ID..."
      />

      {/* 1. Kadi Moja Safi: Jumla ya Salio Unalodaiwa */}
      <div className="max-w-sm">
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald-500/20 blur-2xl" />
          <div className="relative flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <Banknote className="h-4 w-4" />
            <Bi sw="Jumla ya Salio Unalodaiwa" en="Total Balance Owed" />
          </div>
          <div className="relative mt-2 text-3xl font-black tracking-tight tabular-nums">
            {formatTZS(totalLiability)}
          </div>
          <div className="relative mt-1.5 text-[11px] text-slate-300">
            <Bi
              sw={`Salio la watumiaji: ${formatTZS(totalHeldBalances)} · Wanaosubiri simu: ${formatTZS(totalPendingWithdraws)}`}
              en={`User balances: ${formatTZS(totalHeldBalances)} · Awaiting payout: ${formatTZS(totalPendingWithdraws)}`}
            />
          </div>
        </div>
      </div>

      {/* 2. Walioomba Kutoa Pesa */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-950">
            <Bi sw="Walioomba Kutoa Pesa" en="Withdrawal Requests" />
          </h2>
          {awaitingSend.length > 0 && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
              {awaitingSend.length}
            </span>
          )}
        </div>
        {awaitingSend.length === 0 ? (
          <div className="card py-8 text-center text-sm text-slate-500">
            {q ? (
              <Bi
                sw={`Hakuna ombi linalolingana na "${q}".`}
                en={`No withdrawal requests matching "${q}".`}
              />
            ) : (
              <Bi sw="Hakuna aliyeomba kutoa pesa kwa sasa." en="No withdrawal requests at the moment." />
            )}
          </div>
        ) : (
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3"><Bi sw="Mtumiaji" en="User" /></th>
                    <th className="px-4 py-3"><Bi sw="Namba ya Simu" en="Phone" /></th>
                    <th className="px-4 py-3"><Bi sw="Kiasi" en="Amount" /></th>
                    <th className="px-4 py-3"><Bi sw="Tarehe" en="Date" /></th>
                    <th className="px-4 py-3"><Bi sw="Hatua" en="Action" /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {awaitingSend.map((p) => (
                    <tr key={p.id} className="hover:bg-white/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950">{p.profiles?.full_name ?? "-"}</div>
                        <div className="text-xs text-slate-500">{p.profiles?.email}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">{p.phone || "-"}</td>
                      <td className="px-4 py-3 font-bold text-emerald-700">{formatTZS(p.amount)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDate(p.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <form action={reviewAffiliatePayoutAction}>
                            <input type="hidden" name="id" value={p.id} />
                            <input type="hidden" name="approve" value="1" />
                            <button className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500">
                              <Check className="h-3.5 w-3.5" /> Ruhusu (Complete)
                            </button>
                          </form>
                          <form action={reviewAffiliatePayoutAction}>
                            <input type="hidden" name="id" value={p.id} />
                            <input type="hidden" name="approve" value="0" />
                            <button className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700 hover:bg-rose-200">
                              <X className="h-3.5 w-3.5" /> Kataa
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 3. Historia ya Waliolipwa */}
      {completedPayouts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-950">
            <Bi sw="Historia ya Waliolipwa" en="Completed Payouts" />
          </h2>
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3"><Bi sw="Mtumiaji" en="User" /></th>
                    <th className="px-4 py-3"><Bi sw="Namba ya Simu" en="Phone" /></th>
                    <th className="px-4 py-3"><Bi sw="Kiasi" en="Amount" /></th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3"><Bi sw="Tarehe" en="Date" /></th>
                    <th className="px-4 py-3"><Bi sw="Maelezo" en="Note" /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {completedPayouts.map((p) => (
                    <tr key={p.id} className="hover:bg-white/40">
                      <td className="px-4 py-3 font-semibold text-slate-950">{p.profiles?.full_name ?? "-"}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">{p.phone || "-"}</td>
                      <td className="px-4 py-3 font-bold text-emerald-700">{formatTZS(p.amount)}</td>
                      <td className="px-4 py-3"><TxStatusBadge status={p.status} /></td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDate(p.created_at)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{p.note || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
