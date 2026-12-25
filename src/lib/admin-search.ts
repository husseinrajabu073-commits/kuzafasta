export function expandSearchTerms(rawQuery: string): string[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const terms = new Set<string>([q]);
  const strippedHash = q.replace(/^#/, "").trim();
  if (strippedHash) terms.add(strippedHash);

  const digits = q.replace(/[\s\-()+]/g, "");
  if (/^\d{7,15}$/.test(digits)) {
    terms.add(digits);
    if (digits.startsWith("0") && digits.length === 10) {
      terms.add(`255${digits.slice(1)}`);
      terms.add(digits.slice(1));
    } else if (digits.startsWith("255") && digits.length === 12) {
      terms.add(`0${digits.slice(3)}`);
      terms.add(digits.slice(3));
    }
  }

  return Array.from(terms);
}

export function matchesAdminQuery(
  rawQuery: string,
  fields: (string | number | null | undefined)[],
): boolean {
  const terms = expandSearchTerms(rawQuery);
  if (terms.length === 0) return true;

  const haystack = fields
    .filter((f) => f !== null && f !== undefined && String(f).trim() !== "")
    .map((f) => String(f).toLowerCase())
    .join(" ");

  if (!haystack) return false;

  const compactHaystack = haystack.replace(/[\s\-()+]/g, "");

  return terms.some((t) => haystack.includes(t) || compactHaystack.includes(t));
}

export function cleanPostgrestToken(raw: string): string {
  return raw.replace(/[,().%\\]/g, "").trim();
}

export function isUuidLike(raw: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw.trim());
}
