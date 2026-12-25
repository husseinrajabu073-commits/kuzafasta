import { Suspense } from "react";
import { Banknote, Check, Gift, Users, X } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { reviewAffiliatePayoutAction } from "@/app/admin/actions";
import { PageSkeleton } from "@/components/skeleton";
import { TxStatusBadge } from "@/components/status-badge";
import { formatDate, formatNumber, formatTZS } from "@/lib/format";
import type { AffiliatePayout } from "@/lib/types";

export const metadata = { title: "Affiliate & Deni la Kamisheni" };

export default function AdminAffiliatesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Affiliate &amp; Masalio Unayodaiwa</h1>
        <p className="mt-1 text-sm text-slate-600">
          Ona jumla ya kamisheni unazodaiwa na washiriki wa Affiliate, masalio yao, na maombi ya kutoa pesa kwenda simu.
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
  const totalReferrals = participants.reduce((s, u) => s + u.refs, 0);

  return (
    <div className="space-y-8">
      {/* 1. Muhtasari wa Deni la Affiliate */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 p-5 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald-500/20 blur-2xl" />
          <div className="relative flex items-center gap-2 text-xs font-semibold text-emerald-400">
            <Banknote className="h-4 w-4" /> Jumla Unachodaiwa (Affiliate)
          </div>
          <div className="relative mt-2 text-2xl font-black tracking-tight tabular-nums">
            {formatTZS(totalLiability)}
          </div>
          <div className="relative mt-1.5 text-[11px] text-slate-300">
            Masalio: {formatTZS(totalHeldBalances)} · Wanaosubiri simu: {formatTZS(totalPendingWithdraws)}
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Gift className="h-4 w-4 text-emerald-600" /> Wanaosubiri Kutumiwa
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-950">
            {formatTZS(totalPendingWithdraws)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Maombi {formatNumber(awaitingSend.length)} yanayosubiri utume simu
          </div>
        </div>

        <div className="card">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Users className="h-4 w-4 text-emerald-600" /> Washiriki wa Affiliate
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-950">
            {formatNumber(participants.length)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Jumla ya wateja walioalikwa: {formatNumber(totalReferrals)}
          </div>
        </div>
      </div>

      {/* 2. Waliotoa Pesa Wanaosubiri Kutumiwa na Kubonyezwa Complete */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-950">
            Waliotoa Pesa (Salio Limeshakatwa — Tuma Kwenye Simu)
          </h2>
          {awaitingSend.length > 0 && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
              Wanaosubiri kutumiwa: {awaitingSend.length}
            </span>
          )}
        </div>
        {awaitingSend.length === 0 ? (
          <div className="card py-8 text-center text-sm text-slate-500">
            Hakuna anayedai kutumiwa pesa kwa sasa.
          </div>
        ) : (
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Mtumiaji</th>
                    <th className="px-4 py-3">Namba ya Simu</th>
                    <th className="px-4 py-3">Kiasi</th>
                    <th className="px-4 py-3">Tarehe</th>
                    <th className="px-4 py-3">Hatua</th>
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

      {/* 3. Washiriki Wote & Salio Lao la Kamisheni */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-950">
          Washiriki wa Affiliate &amp; Masalio Yao (Unayodaiwa)
        </h2>
        {participants.length === 0 ? (
          <div className="card py-8 text-center text-sm text-slate-500">
            Bado hakuna mtumiaji aliyeanza kutumia kipengele cha Alika &amp; Pata 5%.
          </div>
        ) : (
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Mshiriki</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Aliowaalika</th>
                    <th className="px-4 py-3">Jumla Aliyovuna</th>
                    <th className="px-4 py-3">Salio Lake (Deni)</th>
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
          <h2 className="text-lg font-bold text-slate-950">Historia ya Malipo Yaliyokamilika</h2>
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Mtumiaji</th>
                    <th className="px-4 py-3">Namba ya Simu</th>
                    <th className="px-4 py-3">Kiasi</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Tarehe</th>
                    <th className="px-4 py-3">Maelezo</th>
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
