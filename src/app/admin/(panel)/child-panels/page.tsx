import { Suspense } from "react";
import { CheckCircle2, Clock, Globe, KeyRound, Save, Wallet } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { listResellersWithKeys } from "@/lib/api-keys";
import { matchesAdminQuery } from "@/lib/admin-search";
import { updateChildPanelAction } from "@/app/admin/actions";
import { AdminSearchBar } from "@/components/admin-search-bar";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { CHILD_PANEL_STATUS_MAP } from "@/lib/child-panels";
import { formatDate, formatNumber, formatTZS } from "@/lib/format";
import type { ChildPanel } from "@/lib/types";

export const metadata = { title: "Child Panels" };

function pickProfile(raw: unknown): {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  balance: number;
} | null {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  return {
    full_name: typeof r.full_name === "string" ? r.full_name : null,
    email: typeof r.email === "string" ? r.email : null,
    phone: typeof r.phone === "string" ? r.phone : null,
    balance: Number(r.balance ?? 0),
  };
}

export default function AdminChildPanelsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Child Panels" en="Child Panels" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Simamia website za wauzaji (Child Panels) zilizo chini ya Kuzafasta, washa baada ya kuunganisha domain, au simamisha zilizopitiliza muda."
            en="Manage reseller Child Panels under Kuzafasta: activate once domain DNS is connected, or suspend expired panels."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ChildPanelsLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ChildPanelsLoader({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp?.q ?? "").trim();
  const db = await getAdminDb();

  const [{ data, error }, resellerKeys] = await Promise.all([
    db
      .from("child_panels")
      .select("*, profiles(full_name, email, phone, balance)")
      .order("created_at", { ascending: false })
      .limit(300),
    listResellersWithKeys().catch(() => []),
  ]);

  if (error) {
    return (
      <div className="card border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
        Jedwali la <code>child_panels</code> bado halijaongezwa kwenye Supabase SQL Editor. Endesha
        kipande cha <b>Sehemu ya 10</b> kutoka <code>supabase/schema.sql</code> kisha uonyeshe
        upya ukurasa huu.
      </div>
    );
  }

  const resellerSet = new Set(resellerKeys.map((k) => k.userId));

  const allPanels = (data ?? []).map((row) => ({
    panel: {
      id: Number(row.id),
      user_id: String(row.user_id),
      domain: String(row.domain),
      currency: String(row.currency) as ChildPanel["currency"],
      admin_username: String(row.admin_username),
      admin_password: typeof row.admin_password === "string" ? row.admin_password : "",
      monthly_price: Number(row.monthly_price ?? 65000),
      status: String(row.status) as ChildPanel["status"],
      admin_note: typeof row.admin_note === "string" ? row.admin_note : null,
      expires_at: typeof row.expires_at === "string" ? row.expires_at : null,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at),
    },
    profile: pickProfile(row.profiles),
  }));

  const pendingCount = allPanels.filter((x) => x.panel.status === "pending").length;
  const activeCount = allPanels.filter((x) => x.panel.status === "active").length;
  const totalRevenue = allPanels
    .filter((x) => x.panel.status !== "cancelled")
    .reduce((sum, x) => sum + x.panel.monthly_price, 0);

  const filtered = q
    ? allPanels.filter((x) =>
        matchesAdminQuery(q, [
          x.panel.id,
          x.panel.domain,
          x.panel.admin_username,
          x.profile?.full_name,
          x.profile?.phone,
          x.profile?.email,
          x.panel.user_id,
        ]),
      )
    : allPanels;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-emerald-400">
            <Globe className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(allPanels.length)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Jumla ya Child Panels" en="Total Child Panels" />
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(pendingCount)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Zinasubiri Kuandaliwa" en="Pending Setup" />
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(activeCount)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Zinazofanya Kazi" en="Active Panels" />
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-700">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <div className="text-xl font-extrabold text-slate-950">{formatTZS(totalRevenue)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Mapato ya Child Panel" en="Child Panel Revenue" />
            </div>
          </div>
        </div>
      </div>

      <AdminSearchBar
        initialQuery={q}
        placeholderSw="Tafuta domain, username, jina, namba ya simu au #ID..."
        placeholderEn="Search domain, username, customer name, phone or #ID..."
        resultCount={q ? filtered.length : undefined}
      />

      {filtered.length === 0 ? (
        <div className="card py-12 text-center text-sm text-slate-500">
          {q ? (
            <Bi sw="Hakuna Child Panel iliyopatikana kwa utafutaji huo." en="No matching Child Panels found." />
          ) : (
            <Bi sw="Hakuna maombi ya Child Panel bado." en="No Child Panel orders yet." />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(({ panel, profile }) => {
            const st = CHILD_PANEL_STATUS_MAP[panel.status];
            const hasApiKey = resellerSet.has(panel.user_id);
            return (
              <div key={panel.id} className="card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-950 px-2 py-0.5 font-mono text-xs font-bold text-emerald-400">
                        #{panel.id}
                      </span>
                      <span className="text-lg font-extrabold text-slate-950">{panel.domain}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${st.cls}`}>
                        {st.sw}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          hasApiKey
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        <KeyRound className="h-3 w-3" />
                        {hasApiKey ? "Ana Reseller API Key" : "Hana API Key"}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Mteja: <b>{profile?.full_name ?? "Mtumiaji"}</b> ·{" "}
                      {profile?.phone ?? profile?.email ?? panel.user_id} · Salio:{" "}
                      <b>{formatTZS(profile?.balance ?? 0)}</b>
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <div>Imeagizwa: {formatDate(panel.created_at)}</div>
                    <div>
                      Inaisha:{" "}
                      <b className="text-slate-800">
                        {panel.expires_at ? formatDate(panel.expires_at) : "Bado haijawashwa"}
                      </b>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 rounded-xl bg-[#e5ebf2]/70 p-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-slate-500">Sarafu:</span>{" "}
                    <b className="text-slate-900">{panel.currency}</b>
                  </div>
                  <div>
                    <span className="text-slate-500">Admin Username:</span>{" "}
                    <b className="font-mono text-slate-900">{panel.admin_username}</b>
                  </div>
                  <div>
                    <details>
                      <summary className="cursor-pointer font-semibold text-emerald-700 hover:underline">
                        Onyesha Nenosiri la Kuundia
                      </summary>
                      <div className="mt-1 font-mono font-bold text-slate-950">
                        {panel.admin_password}
                      </div>
                    </details>
                  </div>
                </div>

                <form action={updateChildPanelAction} className="grid gap-3 sm:grid-cols-4">
                  <input type="hidden" name="id" value={panel.id} />
                  <div>
                    <label className="label !text-xs">Status</label>
                    <select name="status" defaultValue={panel.status} className="input !py-2 !text-xs">
                      <option value="pending">Inasubiri Kuandaliwa</option>
                      <option value="active">Inafanya Kazi (Active)</option>
                      <option value="suspended">Imesimamishwa</option>
                      <option value="cancelled">Imeghairiwa</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label !text-xs">Maelezo kwa Mteja (Hiari)</label>
                    <input
                      name="admin_note"
                      defaultValue={panel.admin_note ?? ""}
                      placeholder="Mfano: Panel ipo hewani! Ingia .../admin kwa username yako."
                      className="input !py-2 !text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <button className="btn-primary w-full !py-2 !text-xs">
                      <Save className="h-3.5 w-3.5" /> Hifadhi
                    </button>
                  </div>
                </form>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
