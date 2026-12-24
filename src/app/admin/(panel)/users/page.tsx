import { Suspense } from "react";
import { getAdminDb } from "@/lib/admin-auth";
import { PageSkeleton } from "@/components/skeleton";
import { formatDate, formatTZS } from "@/lib/format";
import { AdjustBalanceForm } from "./adjust-balance-form";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Watumiaji" };

export default function UsersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Watumiaji</h1>
        <p className="mt-1 text-sm text-slate-600">Ona watumiaji wote na urekebishe salio lao.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <UsersTable />
      </Suspense>
    </div>
  );
}

async function UsersTable() {
  const supabase = await getAdminDb();
  const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(500);
  const users = (data ?? []) as Profile[];

  return (
    <div className="card overflow-hidden !p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-slate-200/80 bg-[#e5ebf2] text-xs uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Simu</th>
              <th className="px-4 py-3">Salio</th>
              <th className="px-4 py-3">Alijiunga</th>
              <th className="px-4 py-3">Hatua</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70">
            {users.map((u) => (
              <tr key={u.id} className="align-top hover:bg-white/40">
                <td className="px-4 py-3 font-semibold text-slate-950">
                  <div>{u.full_name ?? "-"}</div>
                  {u.email && !u.email.endsWith("@users.kuzafasta.local") && (
                    <div className="text-xs font-normal text-slate-500">{u.email}</div>
                  )}
                </td>
                <td className="px-4 py-3 font-medium text-slate-700">{u.phone || "-"}</td>
                <td className="px-4 py-3 font-bold text-emerald-700">{formatTZS(u.balance)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDate(u.created_at)}</td>
                <td className="px-4 py-3"><AdjustBalanceForm userId={u.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
