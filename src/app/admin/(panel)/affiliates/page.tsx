import { Suspense } from "react";
import { Check, X } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { reviewAffiliatePayoutAction } from "@/app/admin/actions";
import { PageSkeleton } from "@/components/skeleton";
import { TxStatusBadge } from "@/components/status-badge";
import { formatDate, formatTZS } from "@/lib/format";
import type { AffiliatePayout } from "@/lib/types";

export const metadata = { title: "Affiliate Payouts" };

export default function AdminAffiliatesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Affiliate &amp; Waliotoa Pesa</h1>
        <p className="mt-1 text-sm text-slate-600">
          Hapa wanaonekana wateja waliotoa pesa kweli (salio lao tayari limekaguliwa na kukatwa). Baada ya kumtumia kwenye simu yake, bonyeza <b>Ruhusu (Complete)</b>.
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

  const [{ data: payoutRows }, { data: topAffiliates }] = await Promise.all([
    db
      .from("affiliate_payouts")
      .select("*, profiles(full_name, email, phone)")
      .eq("type", "withdraw")
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("profiles")
      .select("id, full_name, email, phone, referral_code, affiliate_balance")
      .gt("affiliate_balance", 0)
      .order("affiliate_balance", { ascending: false })
      .limit(20),
  ]);

  const allPayouts = (payoutRows ?? []) as (AffiliatePayout & {
    profiles: { full_name: string | null; email: string | null; phone: string | null } | null;
  })[];

  const awaitingSend = allPayouts.filter((p) => p.status === "pending");
  const completedPayouts = allPayouts.filter((p) => p.status !== "pending");

  return (
    <div className="space-y-8">
      {/* 1. Waliotoa Pesa Wanaosubiri Kutumiwa na Kubonyezwa Complete */}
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

      {/* 2. Historia ya Waliokwisha Lipwa */}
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

      {(topAffiliates ?? []).length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-950">Watumiaji Wenye Salio la Kamisheni</h2>
          <div className="card overflow-hidden !p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Mtumiaji</th>
                    <th className="px-4 py-3">Referral Code</th>
                    <th className="px-4 py-3">Salio la Kamisheni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {(topAffiliates ?? []).map((u) => (
                    <tr key={u.id} className="hover:bg-white/40">
                      <td className="px-4 py-3 font-semibold text-slate-950">{u.full_name || u.email}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.referral_code || "-"}</td>
                      <td className="px-4 py-3 font-bold text-emerald-700">{formatTZS(Number(u.affiliate_balance ?? 0))}</td>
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
