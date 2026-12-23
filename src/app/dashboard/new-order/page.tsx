import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { getSafeDiscountMapForServices, syncServicePricesWithJap } from "@/lib/pricing-guard";
import { PageSkeleton } from "@/components/skeleton";
import { NewOrderForm } from "./new-order-form";
import type { Service } from "@/lib/types";

export const metadata = { title: "Oda Mpya" };

export default function NewOrderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Weka Oda Mpya</h1>
        <p className="mt-1 text-sm text-slate-600">Chagua mtandao, huduma, bandika link na idadi unayotaka.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <FormLoader />
      </Suspense>
    </div>
  );
}

async function FormLoader() {
  const profile = await requireProfile();
  await syncServicePricesWithJap().catch(() => null);
  const supabase = await createClient();
  const { data } = await supabase
    .from("services")
    .select("*")
    .eq("is_active", true)
    .order("platform")
    .order("rate_per_1000");
  const services = (data ?? []) as Service[];
  const maxDiscountByServiceId = await getSafeDiscountMapForServices(services);
  return (
    <NewOrderForm
      services={services}
      balance={Number(profile.balance)}
      maxDiscountByServiceId={maxDiscountByServiceId}
    />
  );
}
