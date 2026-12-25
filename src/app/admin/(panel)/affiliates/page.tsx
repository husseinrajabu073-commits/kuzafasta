import { Suspense } from "react";
import { Banknote, Check, X } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { reviewAffiliatePayoutAction } from "@/app/admin/actions";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { TxStatusBadge } from "@/components/status-badge";
import { formatDate, formatNumber, formatTZS } from "@/lib/format";
import type { AffiliatePayout } from "@/lib/types";

export const metadata = { title: "Alika & Pata 5%" };

export default function AdminAffiliatesPage() {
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
        <AffiliatesLoader />
      </Suspense>
    </div>
  );
}

async function AffiliatesLoader() {
  const db = await getAdminDb();

  const [{ data: payoutRows }, { data: profileRows }, { data: commRows }] = await Promise.all([
    db
      .from("affiliate_payouts")
      .select("*, profiles(full_name, email, phone)")
      .eq("type", "withdraw")
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("profiles")
      .select("id, full_name, email, phone, referral_code, referred_by, affiliate_balance, created_at")
      .order("affiliate_balance", { ascending: false })
      .limit(500),
    db
      .from("affiliate_commissions")
      .select("referrer_id, amount")
      .limit(2000),
  ]);

  const allPayouts = (payoutRows ?? []) as (AffiliatePayout & {
    profiles: { full_name: string | null; email: string | null; phone: string | null } | null;
  })[];

  const awaitingSend = allPayouts.filter((p) => p.status === "pending");
  const completedPayouts = allPayouts.filter((p) => p.status !== "pending");

  const profiles = (profileRows ?? []) as {
    id: string;
    full_name: string | null;
    email: string | null;
    phone: string | null;
    referral_code: string | null;
    referred_by: string | null;
    affiliate_balance: number;
    created_at: string;
  }[];

  const referredCountByUser = new Map<string, number>();
  for (const p of profiles) {
    if (p.referred_by) {
      referredCountByUser.set(p.referred_by, (referredCountByUser.get(p.referred_by) ?? 0) + 1);
    }
  }

  const earnedByUser = new Map<string, number>();
  for (const c of commRows ?? []) {
    const uid = String(c.referrer_id);
    earnedByUser.set(uid, (earnedByUser.get(uid) ?? 0) + Number(c.amount ?? 0));
  }

  const participants = profiles
    .map((u) => {
      const bal = Number(u.affiliate_balance ?? 0);
      const refs = referredCountByUser.get(u.id) ?? 0;
      const earned = earnedByUser.get(u.id) ?? 0;
      return { ...u, bal, refs, earned };
    })
    .filter((u) => Boolean(u.referral_code) || u.bal > 0 || u.refs > 0 || u.earned > 0)
    .sort((a, b) => b.bal - a.bal || b.earned - a.earned || b.refs - a.refs);

  const totalHeldBalances = participants.reduce((s, u) => s + u.bal, 0);
  const totalPendingWithdraws = awaitingSend.reduce((s, p) => s + Number(p.amount), 0);
  const totalLiability = totalHeldBalances + totalPendingWithdraws;

  return (
    <div className="space-y-8">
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
            <Bi sw="Hakuna aliyeomba kutoa pesa kwa sasa." en="No withdrawal requests at the moment." />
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

      {/* 3. Salio la Washiriki */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-950">
          <Bi sw="Salio la Washiriki" en="Participant Balances" />
        </h2>
        {participants.length === 0 ? (
          <div className="card py-8 text-center text-sm text-slate-500">
            <Bi sw="Hakuna mshiriki bado." en="No participants yet." />
          </div>
        ) : (
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3"><Bi sw="Mtumiaji" en="User" /></th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3"><Bi sw="Aliowaalika" en="Invited" /></th>
                    <th className="px-4 py-3"><Bi sw="Jumla Aliyovuna" en="Total Earned" /></th>
                    <th className="px-4 py-3"><Bi sw="Salio Lake" en="Balance" /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {participants.map((u) => (
                    <tr key={u.id} className="hover:bg-white/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-950">{u.full_name || "-"}</div>
                        <div className="text-xs text-slate-500">
                          {u.phone || (u.email && !u.email.endsWith("@users.kuzafasta.local") ? u.email : "-")}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">{u.referral_code || "-"}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{formatNumber(u.refs)}</td>
                      <td className="px-4 py-3 text-slate-700">{formatTZS(u.earned)}</td>
                      <td className="px-4 py-3 font-extrabold text-emerald-700">{formatTZS(u.bal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 4. Historia ya Malipo Yaliyokamilika */}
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
