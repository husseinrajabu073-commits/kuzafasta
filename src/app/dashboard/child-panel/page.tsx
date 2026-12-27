import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import type { ChildPanel } from "@/lib/types";
import { ChildPanelClient } from "./child-panel-client";

export const metadata = { title: "Child Panel" };

export default function ChildPanelPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Child Panel (Chini ya Kuzafasta)" en="Child Panel (Under Kuzafasta)" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Miliki website yako kamili ya kuuza huduma za Kuzafasta kwa domain yako kwa TZS 65,000 tu kwa mwezi."
            en="Own a branded SMM panel website on your custom domain connected to Kuzafasta for TZS 65,000/month."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ChildPanelLoader />
      </Suspense>
    </div>
  );
}

async function ChildPanelLoader() {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("child_panels")
    .select(
      "id, user_id, domain, currency, admin_username, monthly_price, status, admin_note, expires_at, created_at, updated_at",
    )
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const panels = (data ?? []) as ChildPanel[];

  return (
    <ChildPanelClient
      balance={Number(profile.balance ?? 0)}
      panels={panels}
      setupMissing={Boolean(error)}
    />
  );
}
