export type IssueCategory = {
  id: string;
  titleSw: string;
  titleEn: string;
  hintSw: string;
  hintEn: string;
};

export const ISSUE_CATEGORIES: IssueCategory[] = [
  {
    id: "deposit_missing",
    titleSw: "Tatizo la Malipo / Salio Halijaingia",
    titleEn: "Payment / Missing Deposit",
    hintSw: "Umefanya malipo kwa M-Pesa, Airtel, Yas au HaloPesa lakini salio halijaongezeka.",
    hintEn: "You paid via mobile money but the deposit has not reflected in your wallet.",
  },
  {
    id: "order_issue",
    titleSw: "Oda Imechelewa, Haijakamilika au Ina Hitilafu",
    titleEn: "Delayed, Partial, or Failed Order",
    hintSw: "Oda inachukua muda mrefu, idadi imepungua au status haibadiliki.",
    hintEn: "An order is stuck, incomplete, dropped, or taking too long.",
  },
  {
    id: "account_auth",
    titleSw: "Tatizo la Akaunti, PIN au Google Sign-In",
    titleEn: "Account, PIN, or Google Sign-In",
    hintSw: "Changamoto ya wasifu, kubadili namba ya simu, PIN au akaunti ya Google.",
    hintEn: "Issues with profile settings, phone number updates, PIN, or Google access.",
  },
  {
    id: "reseller_api",
    titleSw: "Tatizo la Reseller API (/api/v2)",
    titleEn: "Reseller API (/api/v2) Issue",
    hintSw: "Hitilafu ya API key, muunganisho wa tovuti yako au bei za API.",
    hintEn: "API key errors, integration issues, or wholesale reseller rate questions.",
  },
  {
    id: "affiliate_payout",
    titleSw: "Tatizo la Affiliate (5%) au Kutoa Pesa",
    titleEn: "Affiliate (5%) or Payout Issue",
    hintSw: "Kamisheni haikusomeka, uhamisho kwenda wallet au ombi la kutoa pesa.",
    hintEn: "Missing referral commission, wallet transfer, or mobile payout status.",
  },
  {
    id: "website_other",
    titleSw: "Hitilafu ya Tovuti au Tatizo Jingine",
    titleEn: "Website Bug or Other Issue",
    hintSw: "Kipengele hakifanyi kazi vizuri kwenye simu/kompyuta au tatizo jingine lolote.",
    hintEn: "A page or button is not working as expected, or any other challenge.",
  },
];

export const REPORT_STATUS_MAP: Record<
  "pending" | "in_review" | "resolved" | "dismissed",
  { sw: string; en: string; className: string }
> = {
  pending: {
    sw: "Inasubiri",
    en: "Pending",
    className: "bg-amber-100 text-amber-800 ring-amber-300",
  },
  in_review: {
    sw: "Inashughulikiwa",
    en: "In Review",
    className: "bg-sky-100 text-sky-800 ring-sky-300",
  },
  resolved: {
    sw: "Imetatuliwa",
    en: "Resolved",
    className: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  },
  dismissed: {
    sw: "Imefungwa / Imepuuzwa",
    en: "Dismissed",
    className: "bg-rose-100 text-rose-800 ring-rose-300",
  },
};

export function countReportWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function getCategoryLabel(categoryId: string, lang: "sw" | "en" = "sw"): string {
  const found = ISSUE_CATEGORIES.find((c) => c.id === categoryId);
  if (!found) return categoryId;
  return lang === "en" ? found.titleEn : found.titleSw;
}

export function isAllowedScreenshotUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    const h = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === "https:" &&
      (h === "i.ibb.co" || h.endsWith(".ibb.co") || h === "i.ibb.co.com" || h.endsWith(".ibb.co.com"))
    );
  } catch {
    return false;
  }
}
