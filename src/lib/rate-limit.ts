import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/utils/supabase/admin";

type ThrottleEntry = { attempts: number; lockedUntil: number; updatedAt: number };
const memoryThrottle = new Map<string, ThrottleEntry>();

export async function getRequestIp(): Promise<string> {
  const h = await headers();
  const vercelIp = h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const realIp = h.get("x-real-ip")?.trim();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (vercelIp || realIp || forwarded || "local").slice(0, 64);
}

export async function isThrottled(key: string): Promise<{ blocked: boolean; waitMins: number }> {
  const now = Date.now();
  const mem = memoryThrottle.get(key);
  if (mem && mem.lockedUntil > now) {
    return { blocked: true, waitMins: Math.max(1, Math.ceil((mem.lockedUntil - now) / 60_000)) };
  }

  const db = createAdminClient();
  if (db) {
    const { data } = await db
      .from("admin_login_guard")
      .select("attempts, locked_until")
      .eq("key", key)
      .maybeSingle();

    if (data?.locked_until) {
      const lockedUntil = new Date(data.locked_until).getTime();
      if (lockedUntil > now) {
        memoryThrottle.set(key, {
          attempts: Number(data.attempts ?? 0),
          lockedUntil,
          updatedAt: now,
        });
        return {
          blocked: true,
          waitMins: Math.max(1, Math.ceil((lockedUntil - now) / 60_000)),
        };
      }
    }
  }

  return { blocked: false, waitMins: 0 };
}

export async function recordThrottleHit(
  key: string,
  maxAttempts: number,
  lockMs: number,
  windowMs = 30 * 60_000,
): Promise<number> {
  const now = Date.now();
  const db = createAdminClient();

  const mem = memoryThrottle.get(key);
  const memExpired = mem && mem.updatedAt > 0 && now - mem.updatedAt > windowMs;
  let prevAttempts = mem && !memExpired ? mem.attempts : 0;
  let prevLockedUntil = mem?.lockedUntil ?? 0;

  if (db) {
    const { data } = await db
      .from("admin_login_guard")
      .select("attempts, locked_until, updated_at")
      .eq("key", key)
      .maybeSingle();
    if (data) {
      const updatedMs = data.updated_at ? new Date(data.updated_at).getTime() : 0;
      const expiredWindow = updatedMs > 0 && now - updatedMs > windowMs;
      prevAttempts = expiredWindow ? 0 : Number(data.attempts ?? 0);
      prevLockedUntil = data.locked_until ? new Date(data.locked_until).getTime() : 0;
    }
  }

  const base = prevLockedUntil > 0 && prevLockedUntil <= now ? 0 : prevAttempts;
  const attempts = base + 1;
  const lockedUntil = attempts >= maxAttempts ? now + lockMs : 0;

  memoryThrottle.set(key, { attempts, lockedUntil, updatedAt: now });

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

export async function clearThrottle(keys: string[]) {
  for (const k of keys) memoryThrottle.delete(k);
  const db = createAdminClient();
  if (db && keys.length > 0) {
    await db.from("admin_login_guard").delete().in("key", keys);
  }
}
