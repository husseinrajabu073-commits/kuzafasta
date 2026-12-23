import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/utils/supabase/admin";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_SECONDS,
  signAdminToken,
  verifyAdminToken,
  verifyPasscodeConstantTime,
} from "@/lib/admin-token";

type GuardEntry = { attempts: number; lockedUntil: number };
const memoryGuard = new Map<string, GuardEntry>();

const IP_SOFT_LIMIT = 5;
const IP_HARD_LIMIT = 10;
const GLOBAL_LIMIT = 15;
const SOFT_LOCK_MS = 15 * 60 * 1000; // Dakika 15
const HARD_LOCK_MS = 24 * 60 * 60 * 1000; // Saa 24
const GLOBAL_LOCK_MS = 30 * 60 * 1000; // Dakika 30

async function getGuardStatus(key: string): Promise<GuardEntry> {
  const mem = memoryGuard.get(key);
  const now = Date.now();
  if (mem && mem.lockedUntil > now) return mem;

  const db = createAdminClient();
  if (db) {
    const { data } = await db
      .from("admin_login_guard")
      .select("attempts, locked_until")
      .eq("key", key)
      .maybeSingle();
    if (data) {
      const lockedUntil = data.locked_until ? new Date(data.locked_until).getTime() : 0;
      const entry = { attempts: Number(data.attempts ?? 0), lockedUntil };
      memoryGuard.set(key, entry);
      return entry;
    }
  }
  return mem ?? { attempts: 0, lockedUntil: 0 };
}

async function recordFailure(key: string, isGlobal: boolean): Promise<number> {
  const prev = await getGuardStatus(key);
  const now = Date.now();
  const baseAttempts = prev.lockedUntil > 0 && prev.lockedUntil <= now ? 0 : prev.attempts;
  const attempts = baseAttempts + 1;

  let lockedUntil = 0;
  if (isGlobal) {
    if (attempts >= GLOBAL_LIMIT) lockedUntil = now + GLOBAL_LOCK_MS;
  } else {
    if (attempts >= IP_HARD_LIMIT) lockedUntil = now + HARD_LOCK_MS;
    else if (attempts >= IP_SOFT_LIMIT) lockedUntil = now + SOFT_LOCK_MS;
  }

  memoryGuard.set(key, { attempts, lockedUntil });

  const db = createAdminClient();
  if (db) {
    await db.from("admin_login_guard").upsert({
      key,
      attempts,
      locked_until: lockedUntil ? new Date(lockedUntil).toISOString() : null,
      updated_at: new Date(now).toISOString(),
    });
  }
  return lockedUntil;
}

async function resetGuard(keys: string[]) {
  for (const k of keys) memoryGuard.delete(k);
  const db = createAdminClient();
  if (db) {
    await db.from("admin_login_guard").delete().in("key", keys);
  }
}

export async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminToken(token);
}

/** Hakikisha Admin amethibitishwa kwa signed cookie; la sivyo mrudishe /admin/login. */
export async function requireAdmin() {
  const ok = await isAdminAuthenticated();
  if (!ok) redirect("/admin/login");
}

/** Rudisha Supabase service_role client BAADA ya requireAdmin(). */
export async function getAdminDb() {
  await requireAdmin();
  const db = createAdminClient();
  if (!db) {
    throw new Error("SUPABASE_SECRET_KEY haijawekwa kwenye .env.local.");
  }
  return db;
}

export async function attemptAdminLogin(
  passcode: string,
  clientIp: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ipKey = `ip:${clientIp}`;
  const globalKey = "global";
  const now = Date.now();

  const [ipGuard, globalGuard] = await Promise.all([
    getGuardStatus(ipKey),
    getGuardStatus(globalKey),
  ]);

  const lockUntil = Math.max(ipGuard.lockedUntil, globalGuard.lockedUntil);
  if (lockUntil > now) {
    const mins = Math.max(1, Math.ceil((lockUntil - now) / 60000));
    return {
      ok: false,
      error: `Majaribio mengi yasiyo sahihi. Jaribu tena baada ya dakika ${mins}.`,
    };
  }

  if (!process.env.ADMIN_PASSCODE?.trim() || !process.env.ADMIN_SESSION_SECRET?.trim()) {
    return { ok: false, error: "Usanidi wa Admin haujakamilika kwenye server." };
  }

  const valid = verifyPasscodeConstantTime(passcode);
  if (!valid) {
    const [ipLock, globalLock] = await Promise.all([
      recordFailure(ipKey, false),
      recordFailure(globalKey, true),
    ]);
    // Chelewesha kidogo kuzuia mashambulizi ya haraka
    await new Promise((r) => setTimeout(r, 500));

    const newLock = Math.max(ipLock, globalLock);
    if (newLock > Date.now()) {
      const mins = Math.max(1, Math.ceil((newLock - Date.now()) / 60000));
      return {
        ok: false,
        error: `Majaribio mengi yasiyo sahihi. Umezuiwa kwa dakika ${mins}.`,
      };
    }
    return { ok: false, error: "Passcode si sahihi." };
  }

  await resetGuard([ipKey, globalKey]);

  const token = signAdminToken();
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_SECONDS,
  });

  return { ok: true };
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
}
