import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE_NAME = "kf_admin_session";
export const ADMIN_SESSION_SECONDS = 8 * 60 * 60; // Saa 8

function getSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) return null;
  return secret;
}

export function verifyPasscodeConstantTime(input: string) {
  const expected = process.env.ADMIN_PASSCODE?.trim();
  if (!expected || !input) return false;
  const a = createHash("sha256").update(input.trim()).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function signAdminToken() {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET haijawekwa kwenye .env.local.");
  }
  const payload = Buffer.from(
    JSON.stringify({
      role: "admin",
      exp: Date.now() + ADMIN_SESSION_SECONDS * 1000,
      jti: randomUUID(),
    }),
  ).toString("base64url");

  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifyAdminToken(token?: string | null) {
  if (!token) return false;
  const secret = getSessionSecret();
  if (!secret) return false;

  const dot = token.indexOf(".");
  if (dot <= 0) return false;

  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig || sig.length !== 64 || !/^[0-9a-f]+$/.test(sig)) {
    return false;
  }

  const expectedSig = createHmac("sha256", secret).update(payload).digest("hex");
  const sigBuf = Buffer.from(sig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
