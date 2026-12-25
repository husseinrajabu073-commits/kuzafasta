import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { getUserApiKeyInfo } from "@/lib/api-keys";
import { createClient } from "@/utils/supabase/server";
import {
  evaluateResellerPricing,
  getCachedSmmServicesMap,
  getPricingConfig,
  syncServicePricesWithJap,
} from "@/lib/pricing-guard";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { ApiManager } from "./api-manager";

export const metadata = { title: "API ya Wauzaji" };

export default function ResellerApiPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="API ya Wauzaji (Reseller API)" en="Reseller API" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Tumia Kuzafasta kama provider wa website yako au panel yako kwa bei zako mwenyewe."
            en="Use Kuzafasta as the provider for your own website or SMM panel at your own markup."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ApiLoader />
      </Suspense>
    </div>
  );
}

async function ApiLoader() {
  const profile = await requireProfile();
  const supabase = await createClient();
  await syncServicePricesWithJap().catch(() => null);

  const [keyInfo, { data: services }, config, japMap] = await Promise.all([
    getUserApiKeyInfo(profile.id),
    supabase
      .from("services")
      .select("id, platform, name, rate_per_1000, min_quantity, max_quantity, provider_service_id")
      .eq("is_active", true)
      .order("platform")
      .order("id"),
    getPricingConfig(),
    getCachedSmmServicesMap(),
  ]);

  return (
    <ApiManager
      initialBalance={Number(profile.balance)}
      initialHasKey={keyInfo.hasKey}
      initialApiKey={keyInfo.apiKey}
      initialMaskedKey={keyInfo.maskedKey}
      initialCreatedAt={keyInfo.createdAt}
      services={(services ?? []).map((s) => {
        const evalRes = evaluateResellerPricing(
          {
            rate_per_1000: Number(s.rate_per_1000),
            provider_service_id: s.provider_service_id,
          },
          japMap,
          config,
        );
        return {
          id: Number(s.id),
          platform: String(s.platform),
          name: String(s.name),
          retail_rate_per_1000: evalRes.retailRateTzs,
          api_rate_per_1000: evalRes.resellerRateTzs,
          discount_pct: evalRes.effectiveDiscountPct,
          min_quantity: Number(s.min_quantity),
          max_quantity: Number(s.max_quantity),
        };
      })}
    />
  );
}
