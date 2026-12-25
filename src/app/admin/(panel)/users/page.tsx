import { Suspense } from "react";
import { getAdminDb } from "@/lib/admin-auth";
import {
  cleanPostgrestToken,
  expandSearchTerms,
  isUuidLike,
  matchesAdminQuery,
} from "@/lib/admin-search";
import { AdminSearchBar } from "@/components/admin-search-bar";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { formatDate, formatTZS } from "@/lib/format";
import { AdjustBalanceForm } from "./adjust-balance-form";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Watumiaji" };

export default function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Watumiaji</h1>
        <p className="mt-1 text-sm text-slate-600">Ona watumiaji wote na urekebishe salio lao.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <UsersTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function UsersTable({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp?.q ?? "").trim();
  const supabase = await getAdminDb();

  let users: Profile[] = [];
  if (q) {
    const clauses: string[] = [];
    for (const term of expandSearchTerms(q)) {
      const safe = cleanPostgrestToken(term);
      if (!safe) continue;
      clauses.push(`full_name.ilike.%${safe}%`, `phone.ilike.%${safe}%`, `email.ilike.%${safe}%`);
      if (isUuidLike(safe)) clauses.push(`id.eq.${safe}`);
    }
    const req = supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(500);
    const { data } = clauses.length > 0 ? await req.or(clauses.join(",")) : await req;
    users = ((data ?? []) as Profile[]).filter((u) =>
      matchesAdminQuery(q, [u.id, u.full_name, u.phone, u.email]),
    );
  } else {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    users = (data ?? []) as Profile[];
  }

  return (
    <div className="space-y-4">
      <AdminSearchBar
        initialQuery={q}
        resultCount={users.length}
        placeholderSw="Tafuta mtumiaji kwa jina, namba ya simu, email au ID..."
        placeholderEn="Search user by name, phone, email, or ID..."
      />

      {users.length === 0 ? (
        <div className="card py-12 text-center text-sm text-slate-500">
          {q ? (
            <Bi
              sw={`Hakuna mtumiaji anayelingana na "${q}".`}
              en={`No user matching "${q}".`}
            />
          ) : (
            <Bi sw="Hakuna watumiaji bado." en="No users yet." />
          )}
        </div>
      ) : (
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
      )}
    </div>
  );
}
