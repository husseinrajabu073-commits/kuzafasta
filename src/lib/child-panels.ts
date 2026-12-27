export const CHILD_PANEL_MONTHLY_TZS = 65_000;

export const CHILD_PANEL_CURRENCIES = [
  { code: "TZS", label: "TZS - Shilingi ya Tanzania" },
  { code: "USD", label: "USD - Dola ya Marekani" },
  { code: "KES", label: "KES - Shilingi ya Kenya" },
  { code: "UGX", label: "UGX - Shilingi ya Uganda" },
] as const;

export const CHILD_PANEL_NAMESERVERS = ["ns1.kuzafasta.com", "ns2.kuzafasta.com"] as const;

export const CHILD_PANEL_STATUS_MAP: Record<
  "pending" | "active" | "suspended" | "cancelled",
  { sw: string; en: string; cls: string }
> = {
  pending: {
    sw: "Inasubiri Kuandaliwa",
    en: "Pending Setup",
    cls: "bg-amber-100 text-amber-800",
  },
  active: {
    sw: "Inafanya Kazi",
    en: "Active",
    cls: "bg-emerald-100 text-emerald-800",
  },
  suspended: {
    sw: "Imesimamishwa",
    en: "Suspended",
    cls: "bg-rose-100 text-rose-800",
  },
  cancelled: {
    sw: "Imeghairiwa",
    en: "Cancelled",
    cls: "bg-slate-200 text-slate-700",
  },
};

const RESERVED_DOMAINS = ["kuzafasta.com", "kuzafasta.tz", "kuzafasta.vercel.app", "kuzafasta.onrender.com", "localhost"];

/** Strip protocol, path, port, and validate standard domain hostname. */
export function normalizeChildPanelDomain(raw: string): string | null {
  let cleaned = raw.trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//, "").replace(/^www\./, "");
  cleaned = cleaned.split("/")[0]?.split("?")[0]?.split("#")[0]?.split(":")[0]?.trim() ?? "";

  if (cleaned.length < 4 || cleaned.length > 120) return null;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(cleaned)) {
    return null;
  }
  if (RESERVED_DOMAINS.some((r) => cleaned === r || cleaned.endsWith(`.${r}`))) {
    return null;
  }
  return cleaned;
}
