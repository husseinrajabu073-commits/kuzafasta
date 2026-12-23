export function formatTZS(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  return `TZS ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function formatNumber(value: number | string | null | undefined) {
  return Number(value ?? 0).toLocaleString("en-US");
}

export function formatDate(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function calcCost(ratePer1000: number, quantity: number) {
  return Math.round(((ratePer1000 * quantity) / 1000) * 100) / 100;
}
