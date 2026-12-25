import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { ensureUserReferralCode } from "@/lib/affiliate";
import { isMobileMoneyTzPhone, normalizeTzPhone } from "@/lib/phone";
import { createAdminClient } from "@/utils/supabase/admin";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { AffiliateClient } from "./affiliate-client";
import type { AffiliateCommission, AffiliatePayout } from "@/lib/types";

export const metadata = { title: "Alika & Pata 5%" };

export default function AffiliatePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Alika & Pata 5% (Affiliate)" en="Affiliate Program (5%)" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Alika wateja wapya, vuna 5% ya kila oda yao iliyokamilika, na simamia salio lako la kamisheni hapa."
            en="Refer new customers, earn 5% on every completed order they place, and manage your separate commission balance here."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <AffiliateLoader />
      </Suspense>
    </div>
  );
}

async function AffiliateLoader() {
  const profile = await requireProfile();
  const referralCode = await ensureUserReferralCode(profile.id, profile.full_name);

  const admin = createAdminClient();
  let referredCount = 0;
  let commissions: AffiliateCommission[] = [];
  let payouts: AffiliatePayout[] = [];
  let affiliateBalance = Number(profile.affiliate_balance ?? 0);

  if (admin) {
    const [
      { data: profRow },
      { count },
      { data: commRows },
      { data: payoutRows },
    ] = await Promise.all([
      admin.from("profiles").select("affiliate_balance").eq("id", profile.id).maybeSingle(),
      admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("referred_by", profile.id),
      admin
        .from("affiliate_commissions")
        .select("*")
        .eq("referrer_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("affiliate_payouts")
        .select("*")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (profRow && profRow.affiliate_balance !== undefined) {
      affiliateBalance = Number(profRow.affiliate_balance);
    }
    referredCount = count ?? 0;
    commissions = (commRows ?? []) as AffiliateCommission[];
    payouts = (payoutRows ?? []) as AffiliatePayout[];
  }

  const totalEarned = commissions.reduce((sum, c) => sum + Number(c.amount), 0);
  const normalizedPhone = normalizeTzPhone(profile.phone ?? "");
  const defaultPhone = isMobileMoneyTzPhone(normalizedPhone) ? normalizedPhone : "";

  return (
    <AffiliateClient
      referralCode={referralCode}
      affiliateBalance={affiliateBalance}
      walletBalance={Number(profile.balance)}
      defaultPhone={defaultPhone}
      referredCount={referredCount}
      totalEarned={totalEarned}
      commissions={commissions}
      payouts={payouts}
    />
  );
}
