import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { createAdminClient } from "@/utils/supabase/admin";
import { isSmmConfigured, listSmmServices, type SmmServiceItem } from "@/lib/smm";
import type { Service } from "@/lib/types";

export type PricingConfig = {
  usdToTzs: number;
  minProfitPct: number;
  autoSyncPrices: boolean;
  resellerDiscountPct: number;
  resellerMinProfitPct: number;
};

export type ResellerPriceEval = {
  retailRateTzs: number;
  resellerRateTzs: number;
  effectiveDiscountPct: number;
  providerCostTzs: number | null;
  profitTzs: number | null;
  profitPct: number | null;
};

export type ProfitStatus = "healthy" | "low" | "loss" | "unlinked";

export type ServiceProfitEval = {
  status: ProfitStatus;
  japUsdRate: number | null;
  providerCostTzs: number | null;
  sellingRateTzs: number;
  profitTzs: number | null;
  profitPct: number | null;
  targetPct: number | null;
  breakEvenUsd: number | null;
  suggestedTzs: number | null;
};

const DEFAULT_CONFIG: PricingConfig = {
  usdToTzs: 2700,
  minProfitPct: 25,
  autoSyncPrices: true,
  resellerDiscountPct: 15,
  resellerMinProfitPct: 10,
};

const CFG_KEYS = {
  usdToTzs: "cfg:usd_to_tzs",
  minProfitPct: "cfg:min_profit_pct",
  autoSyncPrices: "cfg:auto_sync_prices",
  resellerDiscountPct: "cfg:reseller_discount_pct",
  resellerMinProfitPct: "cfg:reseller_min_profit_pct",
} as const;

const SVC_PCT_PREFIX = "svc_pct:";

let cachedJapMap: { value: Map<string, SmmServiceItem>; expiresAt: number } | null = null;
let lastPriceSyncAt = 0;
let activePriceSync: Promise<{ checked: number; updated: number }> | null = null;

export function roundUpNiceTzs(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 50;
  const step = amount < 1000 ? 50 : amount < 10_000 ? 100 : 500;
  return Math.ceil(amount / step) * step;
}

export function roundNiceTzs(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 50;
  const step = amount < 1000 ? 50 : amount < 10_000 ? 100 : 500;
  return Math.max(step, Math.round(amount / step) * step);
}

async function fetchPricingConfigRaw(): Promise<PricingConfig> {
  const db = createAdminClient();
  if (!db) return DEFAULT_CONFIG;

  try {
    const { data } = await db
      .from("admin_login_guard")
      .select("key, attempts")
      .in("key", Object.values(CFG_KEYS));

    const map = new Map((data ?? []).map((r) => [r.key, Number(r.attempts)]));
    const usdRaw = map.get(CFG_KEYS.usdToTzs);
    const pctRaw = map.get(CFG_KEYS.minProfitPct);
    const autoRaw = map.get(CFG_KEYS.autoSyncPrices);
    const resDiscRaw = map.get(CFG_KEYS.resellerDiscountPct);
    const resMinRaw = map.get(CFG_KEYS.resellerMinProfitPct);

    return {
      usdToTzs: usdRaw && usdRaw >= 1000 ? usdRaw : DEFAULT_CONFIG.usdToTzs,
      minProfitPct:
        pctRaw !== undefined && pctRaw >= 0 && pctRaw <= 500
          ? pctRaw
          : DEFAULT_CONFIG.minProfitPct,
      autoSyncPrices: autoRaw === undefined ? DEFAULT_CONFIG.autoSyncPrices : autoRaw !== 0,
      resellerDiscountPct:
        resDiscRaw !== undefined && resDiscRaw >= 0 && resDiscRaw <= 50
          ? resDiscRaw
          : DEFAULT_CONFIG.resellerDiscountPct,
      resellerMinProfitPct:
        resMinRaw !== undefined && resMinRaw >= 0 && resMinRaw <= 500
          ? resMinRaw
          : DEFAULT_CONFIG.resellerMinProfitPct,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

async function fetchPricingConfigCached(): Promise<PricingConfig> {
  "use cache";
  cacheLife("minutes");
  cacheTag("pricing-config");
  return fetchPricingConfigRaw();
}

export async function getPricingConfig(bypassCache = false): Promise<PricingConfig> {
  if (!bypassCache) {
    return fetchPricingConfigCached();
  }
  return fetchPricingConfigRaw();
}

export async function savePricingConfig(next: PricingConfig): Promise<{ ok: boolean; error?: string }> {
  const db = createAdminClient();
  if (!db) return { ok: false, error: "SUPABASE_SECRET_KEY haijawekwa." };

  const usdToTzs = Math.round(next.usdToTzs);
  const minProfitPct = Math.round(next.minProfitPct);
  const resellerDiscountPct = Math.round(next.resellerDiscountPct);
  const resellerMinProfitPct = Math.round(next.resellerMinProfitPct);

  if (!Number.isFinite(usdToTzs) || usdToTzs < 1000 || usdToTzs > 20_000) {
    return { ok: false, error: "Kiwango cha 1 USD lazima kiwe kati ya TZS 1,000 na TZS 20,000." };
  }
  if (!Number.isFinite(minProfitPct) || minProfitPct < 0 || minProfitPct > 500) {
    return { ok: false, error: "Faida ya chini (%) lazima iwe kati ya 0% na 500%." };
  }
  if (!Number.isFinite(resellerDiscountPct) || resellerDiscountPct < 0 || resellerDiscountPct > 50) {
    return { ok: false, error: "Punguzo la API (%) lazima liwe kati ya 0% na 50%." };
  }
  if (!Number.isFinite(resellerMinProfitPct) || resellerMinProfitPct < 0 || resellerMinProfitPct > 500) {
    return { ok: false, error: "Faida ya chini ya API (%) lazima iwe kati ya 0% na 500%." };
  }

  const nowIso = new Date().toISOString();
  const { error } = await db.from("admin_login_guard").upsert([
    { key: CFG_KEYS.usdToTzs, attempts: usdToTzs, locked_until: null, updated_at: nowIso },
    { key: CFG_KEYS.minProfitPct, attempts: minProfitPct, locked_until: null, updated_at: nowIso },
    {
      key: CFG_KEYS.autoSyncPrices,
      attempts: next.autoSyncPrices ? 1 : 0,
      locked_until: null,
      updated_at: nowIso,
    },
    {
      key: CFG_KEYS.resellerDiscountPct,
      attempts: resellerDiscountPct,
      locked_until: null,
      updated_at: nowIso,
    },
    {
      key: CFG_KEYS.resellerMinProfitPct,
      attempts: resellerMinProfitPct,
      locked_until: null,
      updated_at: nowIso,
    },
  ]);

  if (error) return { ok: false, error: error.message };

  revalidateTag("pricing-config", "max");
  return { ok: true };
}

async function fetchSlimJapItemsCached(): Promise<SmmServiceItem[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("jap-services");
  if (!isSmmConfigured()) return [];
  try {
    const list = await listSmmServices({ noStore: false });
    if (!Array.isArray(list)) return [];
    return list.map((item) => ({
      service: item.service,
      name: item.name,
      rate: item.rate,
      min: item.min,
      max: item.max,
    }));
  } catch {
    return [];
  }
}

export async function getCachedActiveServices(): Promise<Service[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("active-services");
  const db = createAdminClient();
  if (!db) return [];
  const { data } = await db
    .from("services")
    .select("*")
    .eq("is_active", true)
    .order("platform")
    .order("rate_per_1000");
  return (data ?? []) as Service[];
}

export async function getCachedSmmServicesMap(bypassCache = false): Promise<Map<string, SmmServiceItem>> {
  if (!isSmmConfigured()) return new Map();
  const now = Date.now();
  if (!bypassCache && cachedJapMap && cachedJapMap.expiresAt > now) {
    return cachedJapMap.value;
  }

  try {
    const list = bypassCache
      ? await listSmmServices({ noStore: true })
      : await fetchSlimJapItemsCached();
    const map = new Map<string, SmmServiceItem>();
    if (Array.isArray(list)) {
      for (const item of list) {
        map.set(String(item.service), item);
      }
    }
    if (map.size > 0) {
      cachedJapMap = { value: map, expiresAt: now + 120_000 };
    }
    return map;
  } catch {
    return cachedJapMap?.value ?? new Map();
  }
}

async function fetchTargetMarginsCached(): Promise<[number, number][]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("pricing-config");
  const db = createAdminClient();
  const pairs: [number, number][] = [];
  if (!db) return pairs;

  try {
    const { data } = await db
      .from("admin_login_guard")
      .select("key, attempts")
      .like("key", `${SVC_PCT_PREFIX}%`);

    for (const row of data ?? []) {
      const id = Number(String(row.key).slice(SVC_PCT_PREFIX.length));
      if (Number.isInteger(id) && id > 0) {
        pairs.push([id, Number(row.attempts) / 100]);
      }
    }
  } catch {
    // Ignore transient read issues
  }
  return pairs;
}

export async function getTargetMarginsMap(): Promise<Map<number, number>> {
  return new Map(await fetchTargetMarginsCached());
}

/**
 * Hifadhi faida lengwa (%) ya huduma baada ya Admin kuihariri au kuiunda mwenyewe.
 */
export async function syncServiceMarginBaseline(
  serviceId: number,
  sellingRateTzs: number,
  providerServiceId: string | null,
) {
  const pid = providerServiceId?.trim();
  if (!pid || !isSmmConfigured()) return;

  const db = createAdminClient();
  if (!db) return;

  const [config, japMap] = await Promise.all([
    getPricingConfig(),
    getCachedSmmServicesMap(),
  ]);

  const japItem = japMap.get(pid);
  const japUsdRate = japItem ? Number(japItem.rate) : 0;
  if (!(japUsdRate > 0)) return;

  const rawCostTzs = japUsdRate * config.usdToTzs;
  if (!(rawCostTzs > 0)) return;

  const rawPct = ((sellingRateTzs - rawCostTzs) / rawCostTzs) * 100;
  const clampedBps = Math.max(0, Math.min(10_000_000, Math.round(rawPct * 100)));

  await db.from("admin_login_guard").upsert({
    key: `${SVC_PCT_PREFIX}${serviceId}`,
    attempts: clampedBps,
    locked_until: null,
    updated_at: new Date().toISOString(),
  });
}

export function evaluateServiceProfit(
  service: Pick<Service, "rate_per_1000" | "provider_service_id"> & { id?: number },
  japMap: Map<string, SmmServiceItem>,
  config: PricingConfig,
  targetPctMap?: Map<number, number>,
): ServiceProfitEval {
  const sellingRateTzs = Number(service.rate_per_1000);
  const pid = service.provider_service_id?.trim();
  const japItem = pid ? japMap.get(pid) : undefined;
  const japUsdRate = japItem ? Number(japItem.rate) : null;

  if (japUsdRate === null || !Number.isFinite(japUsdRate) || japUsdRate <= 0) {
    return {
      status: "unlinked",
      japUsdRate: null,
      providerCostTzs: null,
      sellingRateTzs,
      profitTzs: null,
      profitPct: null,
      targetPct: null,
      breakEvenUsd: null,
      suggestedTzs: null,
    };
  }

  const rawCostTzs = japUsdRate * config.usdToTzs;
  const providerCostTzs = Math.ceil(rawCostTzs);
  const profitTzs = sellingRateTzs - providerCostTzs;
  const profitPct = rawCostTzs > 0 ? Math.round(((sellingRateTzs - rawCostTzs) / rawCostTzs) * 100) : 0;
  const breakEvenUsd = Math.floor(sellingRateTzs / japUsdRate);

  const savedTarget = service.id ? targetPctMap?.get(service.id) : undefined;
  const targetPct = savedTarget !== undefined ? Math.max(savedTarget, config.minProfitPct) : config.minProfitPct;

  const minAllowedTzs = roundUpNiceTzs(rawCostTzs * (1 + config.minProfitPct / 100));
  const suggestedTzs = Math.max(minAllowedTzs, roundNiceTzs(rawCostTzs * (1 + targetPct / 100)));

  let status: ProfitStatus = "healthy";
  if (profitTzs <= 0) status = "loss";
  else if (profitPct < config.minProfitPct) status = "low";

  return {
    status,
    japUsdRate,
    providerCostTzs,
    sellingRateTzs,
    profitTzs,
    profitPct,
    targetPct: Math.round(targetPct),
    breakEvenUsd,
    suggestedTzs,
  };
}

/**
 * Kokotoa bei ya muuzaji (Reseller API) yenye punguzo ukilinganisha na bei ya kawaida (Front),
 * huku ikilinda gharama ya provider (JAP * USD) + faida ya chini ya API (resellerMinProfitPct).
 */
export function evaluateResellerPricing(
  service: Pick<Service, "rate_per_1000" | "provider_service_id">,
  japMap: Map<string, SmmServiceItem>,
  config: PricingConfig,
): ResellerPriceEval {
  const retailRateTzs = Number(service.rate_per_1000);
  if (!(retailRateTzs > 0)) {
    return {
      retailRateTzs,
      resellerRateTzs: retailRateTzs,
      effectiveDiscountPct: 0,
      providerCostTzs: null,
      profitTzs: null,
      profitPct: null,
    };
  }

  const targetDiscount = Math.max(0, Math.min(50, config.resellerDiscountPct));
  const pid = service.provider_service_id?.trim();
  const japItem = pid ? japMap.get(pid) : undefined;
  const japUsdRate = japItem ? Number(japItem.rate) : 0;

  if (pid && !(japUsdRate > 0)) {
    // Ikiwa huduma imeunganishwa na provider lakini bei ya provider haijapatikana sasa hivi,
    // usitoe punguzo bila uhakika ili kuepuka hasara.
    return {
      retailRateTzs,
      resellerRateTzs: retailRateTzs,
      effectiveDiscountPct: 0,
      providerCostTzs: null,
      profitTzs: null,
      profitPct: null,
    };
  }

  if (!pid) {
    const effectiveDiscountPct = Math.round(targetDiscount * 100) / 100;
    const resellerRateTzs =
      Math.round(retailRateTzs * (1 - effectiveDiscountPct / 100) * 100) / 100;
    return {
      retailRateTzs,
      resellerRateTzs,
      effectiveDiscountPct,
      providerCostTzs: null,
      profitTzs: null,
      profitPct: null,
    };
  }

  const rawCostTzs = japUsdRate * config.usdToTzs;
  const providerCostTzs = Math.ceil(rawCostTzs);
  const minSafeRate = rawCostTzs * (1 + config.resellerMinProfitPct / 100);

  if (retailRateTzs <= minSafeRate) {
    return {
      retailRateTzs,
      resellerRateTzs: retailRateTzs,
      effectiveDiscountPct: 0,
      providerCostTzs,
      profitTzs: Math.round(retailRateTzs - providerCostTzs),
      profitPct:
        rawCostTzs > 0
          ? Math.round(((retailRateTzs - rawCostTzs) / rawCostTzs) * 100)
          : null,
    };
  }

  const desiredRate = Math.max(
    Math.ceil(minSafeRate),
    Math.min(retailRateTzs, roundNiceTzs(retailRateTzs * (1 - targetDiscount / 100))),
  );
  const rawDisc = ((retailRateTzs - desiredRate) / retailRateTzs) * 100;
  const effectiveDiscountPct = Math.max(0, Math.min(50, Math.floor(rawDisc * 100) / 100));
  const resellerRateTzs =
    Math.round(retailRateTzs * (1 - effectiveDiscountPct / 100) * 100) / 100;

  return {
    retailRateTzs,
    resellerRateTzs,
    effectiveDiscountPct,
    providerCostTzs,
    profitTzs: Math.round(resellerRateTzs - providerCostTzs),
    profitPct:
      rawCostTzs > 0
        ? Math.round(((resellerRateTzs - rawCostTzs) / rawCostTzs) * 100)
        : null,
  };
}

/**
 * Kokotoa kiwango cha juu cha punguzo (%) kinachoweza kutolewa kwa oda kubwa (10K+)
 * bila kushusha faida chini ya config.minProfitPct.
 */
export function getMaxSafeDiscountPct(
  service: Pick<Service, "rate_per_1000" | "provider_service_id" | "max_quantity">,
  japMap: Map<string, SmmServiceItem>,
  config: PricingConfig,
): number {
  if (Number(service.max_quantity) < 10_000) return 0;

  const sellingRate = Number(service.rate_per_1000);
  if (!(sellingRate > 0)) return 0;

  const pid = service.provider_service_id?.trim();
  if (!pid) return 10;

  const japItem = japMap.get(pid);
  const japUsdRate = japItem ? Number(japItem.rate) : 0;
  if (!(japUsdRate > 0)) return 0;

  const rawCostTzs = japUsdRate * config.usdToTzs;
  const minSafeRate = rawCostTzs * (1 + config.minProfitPct / 100);
  if (sellingRate <= minSafeRate) return 0;

  const maxPct = Math.floor(((sellingRate - minSafeRate) / sellingRate) * 100);
  return Math.max(0, Math.min(20, maxPct));
}

export async function getSafeDiscountMapForServices(
  services: Pick<Service, "id" | "rate_per_1000" | "provider_service_id" | "max_quantity">[],
): Promise<Record<number, number>> {
  const [config, japMap] = await Promise.all([
    getPricingConfig(),
    getCachedSmmServicesMap(),
  ]);
  const map: Record<number, number> = {};
  for (const s of services) {
    map[s.id] = getMaxSafeDiscountPct(s, japMap, config);
  }
  return map;
}

/**
 * Sawazisha bei za TZS za huduma zote kiotomatiki (kupanda NA kushuka) kulingana na bei za JAP + kiwango cha USD,
 * huku faida (%) ya kila huduma ikibaki pale pale. Huzuia oda kutokwama au kuuza kwa hasara.
 */
export async function syncServicePricesWithJap(opts?: {
  force?: boolean;
  maxAgeMs?: number;
}): Promise<{ checked: number; updated: number }> {
  if (!isSmmConfigured()) return { checked: 0, updated: 0 };

  const maxAgeMs = opts?.maxAgeMs ?? 60_000;
  const now = Date.now();
  if (!opts?.force && now - lastPriceSyncAt < maxAgeMs) {
    return { checked: 0, updated: 0 };
  }

  if (activePriceSync && !opts?.force) {
    return activePriceSync;
  }

  const run = async (): Promise<{ checked: number; updated: number }> => {
    const db = createAdminClient();
    if (!db) return { checked: 0, updated: 0 };

    const config = await getPricingConfig(Boolean(opts?.force));
    if (!config.autoSyncPrices && !opts?.force) {
      lastPriceSyncAt = Date.now();
      return { checked: 0, updated: 0 };
    }

    const [japMap, { data: svcRows }, targetMap] = await Promise.all([
      getCachedSmmServicesMap(Boolean(opts?.force)),
      db.from("services").select("id, rate_per_1000, provider_service_id, is_active"),
      getTargetMarginsMap(),
    ]);

    if (japMap.size === 0 || !svcRows) {
      return { checked: 0, updated: 0 };
    }

    const nowIso = new Date().toISOString();
    const baselineUpserts: { key: string; attempts: number; locked_until: null; updated_at: string }[] = [];
    let checked = 0;
    let updated = 0;

    for (const s of svcRows as Pick<Service, "id" | "rate_per_1000" | "provider_service_id" | "is_active">[]) {
      const pid = s.provider_service_id?.trim();
      const japItem = pid ? japMap.get(pid) : undefined;
      const japUsdRate = japItem ? Number(japItem.rate) : 0;
      if (!(japUsdRate > 0)) continue;

      checked++;
      const currentTzs = Number(s.rate_per_1000);
      const rawCostTzs = japUsdRate * config.usdToTzs;

      let targetPct = targetMap.get(s.id);
      if (targetPct === undefined) {
        const initRaw = rawCostTzs > 0 ? ((currentTzs - rawCostTzs) / rawCostTzs) * 100 : config.minProfitPct;
        targetPct = Math.max(config.minProfitPct, Math.round(initRaw * 100) / 100);
        baselineUpserts.push({
          key: `${SVC_PCT_PREFIX}${s.id}`,
          attempts: Math.max(0, Math.min(10_000_000, Math.round(targetPct * 100))),
          locked_until: null,
          updated_at: nowIso,
        });
      } else {
        targetPct = Math.max(targetPct, config.minProfitPct);
      }

      const rawTargetTzs = rawCostTzs * (1 + targetPct / 100);
      const minAllowedTzs = roundUpNiceTzs(rawCostTzs * (1 + config.minProfitPct / 100));
      const candidateTzs = Math.max(minAllowedTzs, roundNiceTzs(rawTargetTzs));

      const belowFloor = currentTzs < minAllowedTzs;
      const shiftedEnough =
        Math.abs(rawTargetTzs - currentTzs) / Math.max(currentTzs, 1) >= 0.03;

      if ((belowFloor || shiftedEnough) && candidateTzs !== currentTzs) {
        const { error } = await db
          .from("services")
          .update({ rate_per_1000: candidateTzs })
          .eq("id", s.id);
        if (!error) updated++;
      }
    }

    if (baselineUpserts.length > 0) {
      await db.from("admin_login_guard").upsert(baselineUpserts);
    }
    if (updated > 0) {
      revalidateTag("active-services", "max");
    }

    lastPriceSyncAt = Date.now();
    return { checked, updated };
  };

  activePriceSync = run().finally(() => {
    activePriceSync = null;
  });

  return activePriceSync;
}
