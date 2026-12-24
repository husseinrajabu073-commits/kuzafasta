import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin.trim());
}

export function hashPin(pin: string): string {
  const clean = pin.trim();
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(clean, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash?: string | null): boolean {
  const clean = pin.trim();
  if (!isValidPin(clean) || !storedHash || !storedHash.includes(":")) return false;

  const [salt, hashHex] = storedHash.split(":");
  if (!salt || !hashHex || !/^[0-9a-f]{64}$/i.test(hashHex)) return false;

  try {
    const derived = scryptSync(clean, salt, 32);
    const storedBuf = Buffer.from(hashHex, "hex");
    if (derived.length !== storedBuf.length) return false;
    return timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}
