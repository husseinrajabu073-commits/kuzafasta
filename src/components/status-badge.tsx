"use client";

import { useLanguage } from "@/components/language-provider";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";
import { cn } from "@/lib/format";

const ORDER_STATUS_EN: Record<string, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  partial: "Partial",
  cancelled: "Cancelled",
};

export function StatusBadge({ status }: { status: string }) {
  const { lang } = useLanguage();
  const s = ORDER_STATUSES[status as OrderStatus] ?? ORDER_STATUSES.pending;
  const label = lang === "en" ? ORDER_STATUS_EN[status] ?? ORDER_STATUS_EN.pending : s.label;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset whitespace-nowrap",
        s.className,
      )}
    >
      {label}
    </span>
  );
}

const TX_STATUS: Record<string, { label: string; labelEn: string; className: string }> = {
  pending: { label: "Inasubiri", labelEn: "Pending", className: "bg-amber-100 text-amber-800 ring-amber-300" },
  completed: { label: "Imekamilika", labelEn: "Completed", className: "bg-emerald-100 text-emerald-800 ring-emerald-300" },
  rejected: { label: "Imekataliwa", labelEn: "Rejected", className: "bg-rose-100 text-rose-800 ring-rose-300" },
};

export function TxStatusBadge({ status }: { status: string }) {
  const { lang } = useLanguage();
  const s = TX_STATUS[status] ?? TX_STATUS.pending;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset whitespace-nowrap",
        s.className,
      )}
    >
      {lang === "en" ? s.labelEn : s.label}
    </span>
  );
}
