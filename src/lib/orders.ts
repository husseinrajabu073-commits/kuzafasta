import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/utils/supabase/admin";
import { calcBulkDiscount } from "@/lib/discounts";
import {
  evaluateResellerPricing,
  getCachedSmmServicesMap,
  getMaxSafeDiscountPct,
  getPricingConfig,
  syncServicePricesWithJap,
} from "@/lib/pricing-guard";
import { addSmmOrder, isSmmConfigured } from "@/lib/smm";
import type { Order } from "@/lib/types";

export function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function placeOrderForUserId(
  userId: string,
  input: { serviceId: number; link: string; quantity: number; isReseller?: boolean },
  legacyUserSupabase?: SupabaseClient,
): Promise<{ order?: Order; discountPct?: number; savedTzs?: number; error?: string }> {
  const { serviceId, link, quantity, isReseller = false } = input;

  const admin = createAdminClient();
  if (!admin) {
    return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };
  }

  // Hakikisha bei za huduma zimeendana na provider (juu au chini) kabla ya kukata salio,
  // kulinda faida ya front-end na API ya wauzaji pamoja na salio lako kwa provider.
  await syncServicePricesWithJap().catch(() => null);

  let discountPct = 0;
  let savedTzs = 0;
  let serviceProviderId: string | null = null;

  const { data: svc } = await admin
    .from("services")
    .select("rate_per_1000, provider_service_id, max_quantity")
    .eq("id", serviceId)
    .maybeSingle();

  if (svc) {
    serviceProviderId = svc.provider_service_id;

    if (isReseller) {
      const [config, japMap] = await Promise.all([
        getPricingConfig(),
        getCachedSmmServicesMap(),
      ]);
      const resellerQuote = evaluateResellerPricing(
        {
          rate_per_1000: Number(svc.rate_per_1000),
          provider_service_id: svc.provider_service_id,
        },
        japMap,
        config,
      );
      discountPct = resellerQuote.effectiveDiscountPct;

      if (quantity >= 10_000) {
        const bulkCap = getMaxSafeDiscountPct(
          {
            rate_per_1000: Number(svc.rate_per_1000),
            provider_service_id: svc.provider_service_id,
            max_quantity: Number(svc.max_quantity),
          },
          japMap,
          { ...config, minProfitPct: Math.min(config.minProfitPct, config.resellerMinProfitPct) },
        );
        const bulkQuote = calcBulkDiscount(Number(svc.rate_per_1000), quantity, bulkCap);
        if (bulkQuote.discountPct > discountPct) {
          discountPct = bulkQuote.discountPct;
        }
      }

      const orig = (Number(svc.rate_per_1000) * quantity) / 1000;
      savedTzs = Math.max(0, Math.round(orig * (discountPct / 100) * 100) / 100);
    } else if (quantity >= 10_000) {
      const [config, japMap] = await Promise.all([
        getPricingConfig(),
        getCachedSmmServicesMap(),
      ]);
      const maxSafe = getMaxSafeDiscountPct(
        {
          rate_per_1000: Number(svc.rate_per_1000),
          provider_service_id: svc.provider_service_id,
          max_quantity: Number(svc.max_quantity),
        },
        japMap,
        config,
      );
      const quote = calcBulkDiscount(Number(svc.rate_per_1000), quantity, maxSafe);
      discountPct = quote.discountPct;
      savedTzs = quote.savedTzs;
    }
  }

  let { data: order, error: rpcError } = await admin.rpc("place_order", {
    p_user_id: userId,
    p_service_id: serviceId,
    p_link: link,
    p_quantity: quantity,
    p_discount_pct: discountPct,
    p_is_reseller: isReseller,
  });

  // Fallback ya muda mfupi kabla ya kuendesha SQL mpya ya p_is_reseller kwenye Supabase
  if (rpcError && rpcError.message.toLowerCase().includes("could not find the function")) {
    const { data: fallbackOrder, error: fallbackErr } = await admin.rpc("place_order", {
      p_user_id: userId,
      p_service_id: serviceId,
      p_link: link,
      p_quantity: quantity,
      p_discount_pct: Math.min(discountPct, 20),
    });
    if (!fallbackErr && fallbackOrder) {
      order = fallbackOrder;
      rpcError = null;
    } else if (
      legacyUserSupabase &&
      fallbackErr?.message.toLowerCase().includes("could not find the function")
    ) {
      const legacyArgs: Record<string, unknown> = {
        p_service_id: serviceId,
        p_link: link,
        p_quantity: quantity,
      };
      if (discountPct > 0) legacyArgs.p_discount_pct = Math.min(discountPct, 20);
      const legacy = await legacyUserSupabase.rpc("place_order", legacyArgs);
      order = legacy.data;
      rpcError = legacy.error;
    } else {
      order = fallbackOrder;
      rpcError = fallbackErr;
    }
  }

  if (rpcError || !order) {
    return { error: rpcError?.message ?? "Imeshindikana kuweka oda." };
  }

  const placed = order as Order;

  if (isSmmConfigured() && serviceProviderId) {
    try {
      const providerData = await addSmmOrder({
        service: serviceProviderId,
        link,
        quantity,
      });

      if (providerData.order) {
        const providerOrderId = String(providerData.order);
        await admin
          .from("orders")
          .update({
            provider_order_id: providerOrderId,
            status: "in_progress",
            updated_at: new Date().toISOString(),
          })
          .eq("id", placed.id);
        return {
          order: {
            ...placed,
            provider_order_id: providerOrderId,
            status: "in_progress",
          },
          discountPct,
          savedTzs,
        };
      }

      console.error("SMM provider error:", providerData.error ?? "Unknown error");
    } catch (err) {
      console.error("SMM provider request failed:", err);
    }
  }

  return { order: placed, discountPct, savedTzs };
}

export async function submitOrder(
  supabase: SupabaseClient,
  input: { serviceId: number; link: string; quantity: number },
): Promise<{ order?: Order; discountPct?: number; savedTzs?: number; error?: string }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Hujaingia kwenye akaunti." };
  }

  return placeOrderForUserId(user.id, input, supabase);
}
