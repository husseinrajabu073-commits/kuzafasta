import { calcCost } from "@/lib/format";

export const BULK_DISCOUNT_TIERS = [
  { minQty: 10_000, pct: 5, label: "10K+" },
  { minQty: 25_000, pct: 10, label: "25K+" },
  { minQty: 50_000, pct: 15, label: "50K+" },
  { minQty: 100_000, pct: 20, label: "100K+" },
] as const;

export type BulkDiscountQuote = {
  discountPct: number;
  originalCost: number;
  finalCost: number;
  savedTzs: number;
  effectiveRatePer1000: number;
};

export function getTierDiscountPct(quantity: number): number {
  if (!Number.isFinite(quantity) || quantity < 10_000) return 0;
  let pct = 0;
  for (const tier of BULK_DISCOUNT_TIERS) {
    if (quantity >= tier.minQty) pct = tier.pct;
  }
  return pct;
}

/**
 * Kokotoa punguzo la wingi (kuanzia 10,000+) likidhibitiwa na maxSafeDiscountPct
 * ili kuhakikisha faida ya chini hailiwi.
 */
export function calcBulkDiscount(
  ratePer1000: number,
  quantity: number,
  maxSafeDiscountPct: number,
): BulkDiscountQuote {
  const safeCap = Math.max(0, Math.min(20, Math.floor(maxSafeDiscountPct)));
  const tierPct = getTierDiscountPct(quantity);
  const discountPct = Math.min(tierPct, safeCap);

  const originalCost = calcCost(ratePer1000, quantity);
  if (discountPct <= 0 || originalCost <= 0) {
    return {
      discountPct: 0,
      originalCost,
      finalCost: originalCost,
      savedTzs: 0,
      effectiveRatePer1000: ratePer1000,
    };
  }

  const effectiveRatePer1000 = Math.round(ratePer1000 * (1 - discountPct / 100) * 100) / 100;
  const finalCost = Math.round(((ratePer1000 * quantity) / 1000) * (1 - discountPct / 100) * 100) / 100;
  const savedTzs = Math.max(0, Math.round((originalCost - finalCost) * 100) / 100);

  return {
    discountPct,
    originalCost,
    finalCost,
    savedTzs,
    effectiveRatePer1000,
  };
}
