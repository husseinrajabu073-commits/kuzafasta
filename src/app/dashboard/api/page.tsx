import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { getUserApiKeyInfo } from "@/lib/api-keys";
import { createClient } from "@/utils/supabase/server";
import { syncServicePricesWithJap } from "@/lib/pricing-guard";
import { PageSkeleton } from "@/components/skeleton";
import { ApiManager } from "./api-manager";

export const metadata = { title: "API ya Wauzaji" };

export default function ResellerApiPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">API ya Wauzaji (Reseller API)</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tumia Kuzafasta kama provider wa website yako au panel yako kwa bei zako mwenyewe.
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

  const [keyInfo, { data: services }] = await Promise.all([
    getUserApiKeyInfo(profile.id),
    supabase
      .from("services")
      .select("id, platform, name, rate_per_1000, min_quantity, max_quantity")
      .eq("is_active", true)
      .order("platform")
      .order("id"),
  ]);

  return (
    <ApiManager
      initialBalance={Number(profile.balance)}
      initialHasKey={keyInfo.hasKey}
      initialApiKey={keyInfo.apiKey}
      initialMaskedKey={keyInfo.maskedKey}
      initialCreatedAt={keyInfo.createdAt}
      services={(services ?? []).map((s) => ({
        id: Number(s.id),
        platform: String(s.platform),
        name: String(s.name),
        rate_per_1000: Number(s.rate_per_1000),
        min_quantity: Number(s.min_quantity),
        max_quantity: Number(s.max_quantity),
      }))}
    />
  );
}
