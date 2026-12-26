import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, Clock, ExternalLink, MessageSquareWarning, Save, SearchCheck } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { matchesAdminQuery } from "@/lib/admin-search";
import { updateSupportReportAction } from "@/app/admin/actions";
import { AdminSearchBar } from "@/components/admin-search-bar";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { formatDate, formatNumber } from "@/lib/format";
import { getCategoryLabel, REPORT_STATUS_MAP } from "@/lib/support-reports";
import type { SupportReport } from "@/lib/types";

export const metadata = { title: "Ripoti za Matatizo" };

function pickProfile(raw: unknown): { full_name: string | null; email: string | null; phone: string | null } | null {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  return {
    full_name: typeof r.full_name === "string" ? r.full_name : null,
    email: typeof r.email === "string" ? r.email : null,
    phone: typeof r.phone === "string" ? r.phone : null,
  };
}

export default function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Ripoti za Matatizo" en="Issue Reports" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Kagua ripoti zenye screenshots kutoka kwa watumiaji, badilisha hali na uandike jibu (ndani ya saa 24–48)."
            en="Review user issue reports with screenshots, update status, and send a reply within 24–48 hours."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ReportsLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ReportsLoader({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp?.q ?? "").trim();
  const db = await getAdminDb();

  const { data, error } = await db
    .from("support_reports")
    .select("*, profiles(full_name, email, phone)")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return (
      <div className="card border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
        Jedwali la <code>support_reports</code> bado halijaongezwa kwenye Supabase SQL Editor. Endesha kipande cha{" "}
        <code>support_reports</code> kutoka <code>supabase/schema.sql</code> kisha uonyeshe upya ukurasa huu.
      </div>
    );
  }

  const allReports = (data ?? []).map((row) => ({
    id: Number(row.id),
    user_id: String(row.user_id),
    category: String(row.category),
    description: String(row.description),
    screenshots: Array.isArray(row.screenshots) ? (row.screenshots as string[]) : [],
    contact_phone: row.contact_phone ? String(row.contact_phone) : null,
    status: String(row.status) as SupportReport["status"],
    admin_reply: row.admin_reply ? String(row.admin_reply) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    profile: pickProfile(row.profiles),
  }));

  const pendingCount = allReports.filter((r) => r.status === "pending").length;
  const reviewCount = allReports.filter((r) => r.status === "in_review").length;
  const resolvedCount = allReports.filter((r) => r.status === "resolved").length;

  const filtered = q
    ? allReports.filter((r) =>
        matchesAdminQuery(q, [
          r.id,
          r.user_id,
          r.category,
          getCategoryLabel(r.category, "sw"),
          getCategoryLabel(r.category, "en"),
          r.description,
          r.contact_phone,
          r.profile?.full_name,
          r.profile?.phone,
          r.profile?.email,
        ]),
      )
    : allReports;

  return (
    <div className="space-y-6">
      <AdminSearchBar
        initialQuery={q}
        resultCount={filtered.length}
        placeholderSw="Tafuta ripoti kwa jina, namba ya simu, email au ID (#12)..."
        placeholderEn="Search reports by name, phone number, email, or ID (#12)..."
      />

      {/* Muhtasari wa Ripoti */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(pendingCount)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Ripoti Zinazosubiri" en="Pending Reports" />
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-700">
            <SearchCheck className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(reviewCount)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Zinashughulikiwa" en="In Review" />
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(resolvedCount)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Zimetatuliwa" en="Resolved" />
            </div>
          </div>
        </div>
      </div>

      {/* Orodha ya Ripoti */}
      {filtered.length === 0 ? (
        <div className="card py-12 text-center text-sm text-slate-500">
          {q ? (
            <Bi
              sw={`Hakuna ripoti inayolingana na "${q}".`}
              en={`No report matching "${q}".`}
            />
          ) : (
            <Bi sw="Hakuna ripoti zilizotumwa bado." en="No reports submitted yet." />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((r) => {
            const st = REPORT_STATUS_MAP[r.status] ?? REPORT_STATUS_MAP.pending;
            const phoneDisplay = r.contact_phone || r.profile?.phone || "-";
            return (
              <div key={r.id} className="card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/70 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-950 px-2 py-0.5 font-mono text-xs font-bold text-emerald-400">
                        #{r.id}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-slate-950">
                        <MessageSquareWarning className="h-4 w-4 text-emerald-600" />
                        {getCategoryLabel(r.category, "sw")}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      <strong className="text-slate-900">{r.profile?.full_name ?? "-"}</strong>
                      {" · "}
                      <span className="font-mono">{phoneDisplay}</span>
                      {r.profile?.email && !r.profile.email.endsWith("@users.kuzafasta.tz") && (
                        <> · {r.profile.email}</>
                      )}
                      {" · "}
                      <Link
                        href={`/admin/users?q=${encodeURIComponent(r.user_id)}`}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        Fungua Mtumiaji →
                      </Link>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${st.className}`}
                    >
                      <Bi sw={st.sw} en={st.en} />
                    </span>
                    <span className="text-xs text-slate-500">{formatDate(r.created_at)}</span>
                  </div>
                </div>

                <p className="whitespace-pre-line rounded-xl bg-[#e5ebf2]/60 p-3.5 text-sm leading-relaxed text-slate-800">
                  {r.description}
                </p>

                {/* Screenshots (1 - 3) */}
                {r.screenshots.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-600">
                      Screenshots ({r.screenshots.length}):
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {r.screenshots.map((url, idx) => (
                        <a
                          key={url + idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group relative h-28 w-28 overflow-hidden rounded-xl border border-white shadow-sm transition hover:ring-2 hover:ring-emerald-500"
                        >
                          <Image
                            src={url}
                            alt={`Screenshot ${idx + 1}`}
                            fill
                            className="object-cover"
                            sizes="112px"
                          />
                          <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded bg-slate-950/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            #{idx + 1} <ExternalLink className="h-2.5 w-2.5" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Fomu ya Admin Kushughulikia na Kujibu */}
                <form
                  action={updateSupportReportAction}
                  className="grid gap-3 rounded-2xl bg-[#e5ebf2]/70 p-3.5 sm:grid-cols-12 sm:items-end"
                >
                  <input type="hidden" name="id" value={r.id} />
                  <div className="sm:col-span-3">
                    <label className="label !text-xs">Hali (Status)</label>
                    <select name="status" defaultValue={r.status} className="input !py-2 !text-xs">
                      <option value="pending">Inasubiri</option>
                      <option value="in_review">Inashughulikiwa</option>
                      <option value="resolved">Imetatuliwa</option>
                      <option value="dismissed">Imefungwa / Lugha Chafu</option>
                    </select>
                  </div>
                  <div className="sm:col-span-7">
                    <label className="label !text-xs">Jibu la Admin kwa Mtumiaji</label>
                    <input
                      name="admin_reply"
                      defaultValue={r.admin_reply ?? ""}
                      placeholder="Andika jibu au maelekezo ya utatuzi kwa mteja..."
                      className="input !py-2 !text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button type="submit" className="btn-primary w-full !px-3 !py-2 !text-xs">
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
