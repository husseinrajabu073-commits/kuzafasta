import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";
import { cn } from "@/lib/format";

export function StatusBadge({ status }: { status: string }) {
  const s = ORDER_STATUSES[status as OrderStatus] ?? ORDER_STATUSES.pending;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset whitespace-nowrap",
        s.className,
      )}
    >
      {s.label}
    </span>
  );
}

const TX_STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: "Inasubiri", className: "bg-amber-100 text-amber-800 ring-amber-300" },
  completed: { label: "Imekamilika", className: "bg-emerald-100 text-emerald-800 ring-emerald-300" },
  rejected: { label: "Imekataliwa", className: "bg-rose-100 text-rose-800 ring-rose-300" },
};

export function TxStatusBadge({ status }: { status: string }) {
  const s = TX_STATUS[status] ?? TX_STATUS.pending;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset whitespace-nowrap",
        s.className,
      )}
    >
      {s.label}
    </span>
  );
}
