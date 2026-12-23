import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/utils/supabase/admin";
import { calcBulkDiscount } from "@/lib/discounts";
import {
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

export async function submitOrder(
  supabase: SupabaseClient,
  input: { serviceId: number; link: string; quantity: number },
): Promise<{ order?: Order; discountPct?: number; savedTzs?: number; error?: string }> {
  const { serviceId, link, quantity } = input;

  // Hakikisha bei za huduma zimeendana na JAP (juu au chini) kabla ya kukata salio, bila kusimamisha oda
  await syncServicePricesWithJap().catch(() => null);

  let discountPct = 0;
  let savedTzs = 0;
  let serviceProviderId: string | null = null;

  const { data: svc } = await supabase
    .from("services")
    .select("rate_per_1000, provider_service_id, max_quantity")
    .eq("id", serviceId)
    .maybeSingle();

  if (svc) {
    serviceProviderId = svc.provider_service_id;
    if (quantity >= 10_000) {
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

  const rpcArgs: Record<string, unknown> = {
    p_service_id: serviceId,
    p_link: link,
    p_quantity: quantity,
  };
  if (discountPct > 0) {
    rpcArgs.p_discount_pct = discountPct;
  }

  const { data: order, error: rpcError } = await supabase.rpc("place_order", rpcArgs);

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
        const admin = createAdminClient();
        if (admin) {
          await admin
            .from("orders")
            .update({
              provider_order_id: providerOrderId,
              status: "in_progress",
              updated_at: new Date().toISOString(),
            })
            .eq("id", placed.id);
        }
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
