import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { createAdminClient } from "@/utils/supabase/admin";
import { getCachedSmmServicesMap, getPricingConfig } from "@/lib/pricing-guard";

export const REFERRAL_COOKIE = "kuzafasta_ref";
export const AFFILIATE_RATE_PCT = 5; // 5% Lifetime kwa oda zote zilizokamilika
export const MIN_AFFILIATE_TRANSFER_TZS = 500;
export const MIN_AFFILIATE_WITHDRAW_TZS = 10_000;

export function sanitizeReferralCode(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 32);
}

function canonicalEmail(email: string | null | undefined): string {
  const e = (email ?? "").trim().toLowerCase();
  const at = e.indexOf("@");
  if (at <= 0) return e;
  let local = e.slice(0, at);
  let domain = e.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") {
    const plus = local.indexOf("+");
    if (plus !== -1) local = local.slice(0, plus);
    local = local.replace(/\./g, "");
  }
  return `${local}@${domain}`;
}

/**
 * Hakikisha mtumiaji ana `referral_code` ya kipekee (itengenezwe moja kwa moja kama hana).
 */
export async function ensureUserReferralCode(
  userId: string,
  preferredName?: string | null,
): Promise<string> {
  const admin = createAdminClient();
  if (!admin) return userId.slice(0, 8);

  const { data: existing } = await admin
    .from("profiles")
    .select("referral_code, full_name")
    .eq("id", userId)
    .maybeSingle();

  if (existing?.referral_code) {
    return existing.referral_code;
  }

  const baseRaw = sanitizeReferralCode(
    (preferredName || existing?.full_name || "user").replace(/\s+/g, ""),
  ).slice(0, 14);
  const base = baseRaw.length >= 2 ? baseRaw : "kuzafasta";

  for (let attempt = 0; attempt < 5; attempt++) {
    const suffix =
      attempt === 0 ? "" : randomBytes(2).toString("hex");
    const candidate = `${base}${suffix}`;

    const { data: taken } = await admin
      .from("profiles")
      .select("id")
      .ilike("referral_code", candidate)
      .neq("id", userId)
      .limit(1);

    if (!taken || taken.length === 0) {
      const { error } = await admin
        .from("profiles")
        .update({ referral_code: candidate })
        .eq("id", userId);
      if (!error) return candidate;
    }
  }

  const fallback = `kf${userId.replace(/-/g, "").slice(0, 8)}`;
  await admin
    .from("profiles")
    .update({ referral_code: fallback })
    .eq("id", userId);
  return fallback;
}

/**
 * Unganisha mtumiaji mpya na mwalikaji wake kutoka cookie (`kuzafasta_ref`) au msimbo wa moja kwa moja.
 * Inazuia kujialika mwenyewe au kubadilisha mwalikaji kwa akaunti za zamani.
 */
export async function applyReferralForNewUser(
  userId: string,
  explicitCode?: string | null,
  newUserPhone?: string | null,
): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;

  let code = sanitizeReferralCode(explicitCode);
  if (!code) {
    const cookieStore = await cookies();
    code = sanitizeReferralCode(cookieStore.get(REFERRAL_COOKIE)?.value);
  }
  if (!code) return false;

  const { data: targetUser } = await admin
    .from("profiles")
    .select("id, referred_by, created_at, phone")
    .eq("id", userId)
    .maybeSingle();

  if (!targetUser || targetUser.referred_by) return false;

  // Ruhusu tu akaunti mpya (ndani ya dakika 30 tangu iundwe) ili akaunti za zamani zisibadilishwe
  const createdMs = new Date(targetUser.created_at).getTime();
  if (Number.isFinite(createdMs) && Date.now() - createdMs > 30 * 60_000) {
    return false;
  }

  const { data: referrer } = await admin
    .from("profiles")
    .select("id, phone, email")
    .ilike("referral_code", code)
    .maybeSingle();

  if (!referrer || referrer.id === userId) return false;

  // Zuia kujialika kwa kutumia namba ileile ya simu au Gmail ya aina moja (+alias / nukta)
  const buyerPhone = (newUserPhone || targetUser.phone || "").trim();
  if (buyerPhone && referrer.phone && buyerPhone === referrer.phone) {
    return false;
  }

  const { data: buyerAuth } = await admin.auth.admin.getUserById(userId);
  const buyerCanon = canonicalEmail(buyerAuth.user?.email);
  const refCanon = canonicalEmail(referrer.email);
  if (buyerCanon && refCanon && buyerCanon === refCanon) {
    return false;
  }

  const { error } = await admin
    .from("profiles")
    .update({ referred_by: referrer.id })
    .eq("id", userId)
    .is("referred_by", null);

  return !error;
}

/**
 * Kokotoa na weka kamisheni ya 5% Lifetime baada ya oda kukamilika (`completed`).
 * Huzuia oda iliyoghairiwa, kujilipa mwenyewe, au kula faida ya chini juu ya gharama ya provider.
 */
export async function processAffiliateCommissionForOrder(orderId: number): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;

  const { data: order } = await admin
    .from("orders")
    .select("id, user_id, service_id, quantity, cost, status, refunded")
    .eq("id", orderId)
    .maybeSingle();

  if (!order || order.status !== "completed" || order.refunded || Number(order.cost) <= 0) {
    return false;
  }

  const { data: buyer } = await admin
    .from("profiles")
    .select("id, referred_by, phone, email")
    .eq("id", order.user_id)
    .maybeSingle();

  if (!buyer?.referred_by || buyer.referred_by === buyer.id) {
    return false;
  }

  const { data: referrer } = await admin
    .from("profiles")
    .select("id, phone, email")
    .eq("id", buyer.referred_by)
    .maybeSingle();

  if (!referrer) return false;

  // Kinga ya udanganyifu #1: Email za Gmail sawa (+tag au nukta)
  const buyerCanon = canonicalEmail(buyer.email);
  const refCanon = canonicalEmail(referrer.email);
  if (buyerCanon && refCanon && buyerCanon === refCanon) return false;

  // Kinga ya udanganyifu #2: Namba ya simu sawa (kwenye wasifu au miamala yote ya kuweka salio)
  const [{ data: refDeposits }, { data: buyerDeposits }] = await Promise.all([
    admin
      .from("transactions")
      .select("phone")
      .eq("user_id", referrer.id)
      .eq("type", "deposit")
      .not("phone", "is", null)
      .limit(50),
    admin
      .from("transactions")
      .select("phone")
      .eq("user_id", buyer.id)
      .eq("type", "deposit")
      .not("phone", "is", null)
      .limit(50),
  ]);

  const refPhones = new Set<string>();
  if (referrer.phone) refPhones.add(referrer.phone.trim());
  for (const r of refDeposits ?? []) {
    if (r.phone) refPhones.add(r.phone.trim());
  }

  if (buyer.phone && refPhones.has(buyer.phone.trim())) return false;
  for (const b of buyerDeposits ?? []) {
    if (b.phone && refPhones.has(b.phone.trim())) return false;
  }

  const orderCost = Number(order.cost);
  let commission = Math.round(orderCost * (AFFILIATE_RATE_PCT / 100) * 100) / 100;

  // Linda faida dhidi ya gharama ya provider (acha angalau 10% ya gharama ya provider kama faida)
  if (order.service_id) {
    const [{ data: svc }, config, japMap] = await Promise.all([
      admin
        .from("services")
        .select("provider_service_id")
        .eq("id", order.service_id)
        .maybeSingle(),
      getPricingConfig(),
      getCachedSmmServicesMap(),
    ]);

    const pid = svc?.provider_service_id?.trim();
    const japUsd = pid ? Number(japMap.get(pid)?.rate ?? 0) : 0;
    if (japUsd > 0) {
      const providerOrderCost = (japUsd * config.usdToTzs * Number(order.quantity)) / 1000;
      const minRetainedProfit = providerOrderCost * 0.1;
      const maxAllowedCommission = Math.max(0, orderCost - providerOrderCost - minRetainedProfit);
      commission = Math.min(commission, Math.floor(maxAllowedCommission * 100) / 100);
    }
  }

  if (commission < 1) return false;

  const { data: credited } = await admin.rpc("credit_affiliate_commission", {
    p_order_id: order.id,
    p_referrer_id: referrer.id,
    p_referred_user_id: buyer.id,
    p_order_cost: orderCost,
    p_rate_pct: AFFILIATE_RATE_PCT,
    p_amount: commission,
  });

  return Boolean(credited);
}
