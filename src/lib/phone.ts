/** Normalize Tanzanian phone numbers to 0XXXXXXXXX (e.g. 0712345678). */
export function normalizeTzPhone(input: string) {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("255") && digits.length === 12) return `0${digits.slice(3)}`;
  if ((digits.startsWith("7") || digits.startsWith("6")) && digits.length === 9) return `0${digits}`;
  return digits;
}

export function isValidTzPhone(normalized: string) {
  return /^0[67]\d{8}$/.test(normalized);
}

const MOBILE_MONEY_PREFIXES = new Set([
  "061", "062", // HaloPesa (Halotel)
  "065", "067", "071", "077", // Mixx by Yas (Tigo / Zantel)
  "068", "069", "078", // Airtel Money
  "073", // T-Pesa (TTCL)
  "074", "075", "076", "079", // M-Pesa (Vodacom)
]);

export const MOBILE_MONEY_ERROR =
  "Namba hii haiungi mkono Mobile Money (tumia M-Pesa 074/075/076/079, Yas 065/067/071/077, Airtel 068/069/078, au HaloPesa 061/062).";

export function isMobileMoneyTzPhone(normalized: string) {
  return isValidTzPhone(normalized) && MOBILE_MONEY_PREFIXES.has(normalized.slice(0, 3));
}

/** Deterministic internal email for phone-based Supabase Auth (no user email needed). */
export function phoneToAuthEmail(normalizedPhone: string) {
  const intl = normalizedPhone.startsWith("0")
    ? `255${normalizedPhone.slice(1)}`
    : normalizedPhone;
  return `${intl}@users.kuzafasta.tz`;
}
