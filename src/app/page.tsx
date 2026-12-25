import { Suspense } from "react";
import { connection } from "next/server";
import { HomeClient } from "@/components/home-client";
import { PricingCatalog, type PricingItem } from "@/components/pricing-catalog";
import { PLATFORMS } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/env";
import { syncServicePricesWithJap } from "@/lib/pricing-guard";
import { createClient } from "@/utils/supabase/server";

const PLATFORM_ORDER = new Map<string, number>(PLATFORMS.map((p, i) => [p.id, i]));

const DEFAULT_PRICING: PricingItem[] = [
  { id: 1, platform: "instagram", name: "Instagram Followers - Quality", rate_per_1000: 8500, min_quantity: 10 },
  { id: 2, platform: "instagram", name: "Instagram Likes - Haraka", rate_per_1000: 1500, min_quantity: 50 },
  { id: 3, platform: "instagram", name: "Instagram Reel Views", rate_per_1000: 300, min_quantity: 100 },
  { id: 4, platform: "instagram", name: "Instagram Comments - Random", rate_per_1000: 5500, min_quantity: 10 },
  { id: 5, platform: "tiktok", name: "TikTok Followers", rate_per_1000: 6500, min_quantity: 10 },
  { id: 6, platform: "tiktok", name: "TikTok Likes", rate_per_1000: 2500, min_quantity: 10 },
  { id: 7, platform: "tiktok", name: "TikTok Views", rate_per_1000: 200, min_quantity: 100 },
  { id: 8, platform: "youtube", name: "YouTube Subscribers", rate_per_1000: 49000, min_quantity: 10 },
  { id: 9, platform: "youtube", name: "YouTube Views", rate_per_1000: 4500, min_quantity: 100 },
  { id: 10, platform: "youtube", name: "YouTube Likes", rate_per_1000: 2500, min_quantity: 50 },
  { id: 19, platform: "youtube", name: "YouTube Watch Time (Video Dakika 30+)", rate_per_1000: 65000, min_quantity: 100 },
  { id: 11, platform: "facebook", name: "Facebook Page Likes + Followers", rate_per_1000: 3000, min_quantity: 100 },
  { id: 12, platform: "facebook", name: "Facebook Post Likes", rate_per_1000: 2500, min_quantity: 10 },
  { id: 13, platform: "facebook", name: "Facebook Video Views", rate_per_1000: 1000, min_quantity: 100 },
  { id: 14, platform: "x", name: "X (Twitter) Followers", rate_per_1000: 5500, min_quantity: 10 },
  { id: 15, platform: "x", name: "X (Twitter) Likes", rate_per_1000: 2500, min_quantity: 10 },
  { id: 16, platform: "x", name: "X (Twitter) Views", rate_per_1000: 250, min_quantity: 100 },
  { id: 17, platform: "telegram", name: "Telegram Channel Members", rate_per_1000: 3500, min_quantity: 10 },
  { id: 18, platform: "telegram", name: "Telegram Post Views", rate_per_1000: 150, min_quantity: 10 },
  { id: 20, platform: "instagram", name: "Instagram Profile Visits + Reach + Impressions", rate_per_1000: 500, min_quantity: 10 },
  { id: 21, platform: "facebook", name: "Facebook Story Views", rate_per_1000: 1800, min_quantity: 100 },
  { id: 22, platform: "tiktok", name: "TikTok Story Views + Likes", rate_per_1000: 2200, min_quantity: 10 },
  { id: 23, platform: "website", name: "Website Traffic Visitors (Direct)", rate_per_1000: 900, min_quantity: 100 },
];

export default function Home() {
  return (
    <HomeClient
      pricingSlot={
        <Suspense fallback={<PricingCatalog items={DEFAULT_PRICING} />}>
          <LivePricing />
        </Suspense>
      }
    />
  );
}

async function LivePricing() {
  await connection();
  let items = DEFAULT_PRICING;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      await syncServicePricesWithJap().catch(() => null);
      const { data } = await supabase
        .from("services")
        .select("id, platform, name, description, rate_per_1000, min_quantity")
        .eq("is_active", true)
        .order("id", { ascending: true });
      if (data && data.length > 0) {
        items = ([...data] as PricingItem[]).sort((a, b) => {
          const pa = PLATFORM_ORDER.get(a.platform) ?? 99;
          const pb = PLATFORM_ORDER.get(b.platform) ?? 99;
          if (pa !== pb) return pa - pb;
          return Number(a.id) - Number(b.id);
        });
      }
    } catch {
      // Fallback to default pricing list
    }
  }
  return <PricingCatalog items={items} />;
}
