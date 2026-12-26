import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { getCachedActiveServices, getSafeDiscountMapForServices } from "@/lib/pricing-guard";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { NewOrderForm } from "./new-order-form";

export const metadata = { title: "Oda Mpya" };

export default function NewOrderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Weka Oda Mpya" en="Place New Order" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Chagua mtandao, huduma, bandika link na idadi unayotaka."
            en="Choose platform, service, paste link and enter your desired quantity."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <FormLoader />
      </Suspense>
    </div>
  );
}

async function FormLoader() {
  const [profile, services] = await Promise.all([
    requireProfile(),
    getCachedActiveServices(),
  ]);
  const maxDiscountByServiceId = await getSafeDiscountMapForServices(services);
  return (
    <NewOrderForm
      services={services}
      balance={Number(profile.balance)}
      maxDiscountByServiceId={maxDiscountByServiceId}
    />
  );
}
