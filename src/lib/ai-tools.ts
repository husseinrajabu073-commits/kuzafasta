import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { getPresssoPaymentStatus, isPresssoConfigured } from "@/lib/pressopay";
import {
  getHarakaPaymentStatus,
  isHarakaConfigured,
  normalizeHarakaStatus,
} from "@/lib/harakapay";
import { isValidHttpUrl, submitOrder } from "@/lib/orders";
import { getCachedActiveServices, getSafeDiscountMapForServices } from "@/lib/pricing-guard";
import { syncOpenOrders } from "@/lib/smm-sync";
import type { Service } from "@/lib/types";

export const AI_TOOL_DECLARATIONS = [
  {
    name: "list_services",
    description:
      "Orodhesha huduma zote za Kuzafasta zilizo hai (au za mtandao fulani) pamoja na ID, bei kwa 1,000 (TZS), kiwango cha chini na cha juu.",
    parameters: {
      type: "OBJECT",
      properties: {
        platform: {
          type: "STRING",
          description:
            "Hiari: instagram, tiktok, youtube, facebook, x, telegram, au website",
        },
      },
    },
  },
  {
    name: "get_my_account",
    description:
      "Angalia taarifa za akaunti ya mtumiaji aliyeingia: salio (TZS), affiliate_balance, referral_code, jina, oda 5 za mwisho (zilizosawazishwa live), na amana 5 za mwisho.",
    parameters: {
      type: "OBJECT",
      properties: {
        order_id: {
          type: "INTEGER",
          description: "Hiari: Namba ya oda (#ID) kama mteja anaulizia oda mahususi.",
        },
      },
    },
  },
  {
    name: "check_and_credit_deposit",
    description:
      "Kagua malipo ya Add Funds (Pressso Pay au HarakaPay) ambayo bado yanasubiri (pending) na kama malipo yamekamilika kwa gateway, weka pesa kwenye wallet ya mtumiaji moja kwa moja.",
    parameters: {
      type: "OBJECT",
      properties: {
        reference: {
          type: "STRING",
          description:
            "Hiari: Reference au Order ID ya malipo (mfano HP... au ref ya Pressso Pay). Ikiachwa tupu, itakagua amana zote za hivi karibuni zinazosubiri.",
        },
      },
    },
  },
  {
    name: "place_order_for_user",
    description:
      "Weka oda ya SMM kwa niaba ya mtumiaji aliyeingia na ukate salio lake. Tumia baada ya kupata service_id, link sahihi, na quantity.",
    parameters: {
      type: "OBJECT",
      properties: {
        service_id: {
          type: "INTEGER",
          description: "ID ya huduma kutoka list_services",
        },
        link: {
          type: "STRING",
          description: "Link kamili ya profile, post au video (inayoanza na https://)",
        },
        quantity: {
          type: "INTEGER",
          description: "Idadi ya followers/likes/views/subscribers",
        },
      },
      required: ["service_id", "link", "quantity"],
    },
  },
];

export async function executeAiTool(
  name: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const supabase = await createClient();

  if (name === "list_services") {
    const allServices = await getCachedActiveServices();
    const platform = typeof args.platform === "string" ? args.platform.trim().toLowerCase() : "";
    const rows = (platform
      ? allServices.filter((s) => s.platform === platform)
      : allServices) as Pick<
      Service,
      "id" | "platform" | "name" | "description" | "rate_per_1000" | "min_quantity" | "max_quantity" | "provider_service_id"
    >[];
    const discountCaps = await getSafeDiscountMapForServices(rows);

    return {
      ok: true,
      bulkDiscountInfo:
        "Oda kuanzia 10,000+ zinapata punguzo moja kwa moja: 10K+ (hadi 5%), 25K+ (hadi 10%), 50K+ (hadi 15%), 100K+ (hadi 20%), kulingana na maxSafeDiscountPct ya huduma.",
      services: rows.map((s) => ({
        id: s.id,
        platform: s.platform,
        name: s.name,
        description: s.description,
        rate_per_1000: s.rate_per_1000,
        min_quantity: s.min_quantity,
        max_quantity: s.max_quantity,
        maxSafeDiscountPct: discountCaps[s.id] ?? 0,
      })),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      loggedIn: false,
      error: "Mtumiaji hajaingia kwenye akaunti. Mwombe aingie (/login) au ajisajili (/register) kwanza.",
    };
  }

  if (name === "get_my_account") {
    await syncOpenOrders({ userId: user.id, maxAgeMs: 5_000 }).catch(() => null);
    const specificOrderId = Number(args.order_id ?? 0);

    const [{ data: profile }, { data: orders }, { data: deposits }, specificOrderRes, { count: referredCount }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, email, phone, balance, affiliate_balance, referral_code")
          .eq("id", user.id)
          .single(),
        supabase
          .from("orders")
          .select("id, service_name, platform, quantity, remains, cost, status, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("transactions")
          .select("id, amount, method, reference, status, note, created_at")
          .eq("user_id", user.id)
          .eq("type", "deposit")
          .order("created_at", { ascending: false })
          .limit(5),
        specificOrderId > 0
          ? supabase
              .from("orders")
              .select("id, service_name, platform, link, quantity, remains, cost, status, refunded, created_at")
              .eq("user_id", user.id)
              .eq("id", specificOrderId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("referred_by", user.id),
      ]);

    return {
      ok: true,
      loggedIn: true,
      profile: profile ? { ...profile, referredCount: referredCount ?? 0 } : null,
      specificOrder: specificOrderRes.data ?? null,
      recentOrders: orders ?? [],
      recentDeposits: deposits ?? [],
    };
  }

  if (name === "check_and_credit_deposit") {
    const refFilter = typeof args.reference === "string" ? args.reference.trim().toUpperCase() : "";
    const { data: deposits, error: txErr } = await supabase
      .from("transactions")
      .select("id, amount, method, reference, status, created_at")
      .eq("user_id", user.id)
      .eq("type", "deposit")
      .order("created_at", { ascending: false })
      .limit(15);

    if (txErr) return { ok: false, error: txErr.message };

    const candidates = (deposits ?? []).filter((d) => {
      if (refFilter) return (d.reference ?? "").trim().toUpperCase() === refFilter;
      return d.status === "pending";
    });

    if (candidates.length === 0) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("balance")
        .eq("id", user.id)
        .single();
      return {
        ok: true,
        checkedCount: 0,
        creditedAmount: 0,
        balance: profile?.balance ?? 0,
        message: refFilter
          ? `Hakuna muamala wenye reference ${refFilter} kwenye akaunti yako.`
          : "Hakuna malipo yanayosubiri (pending) kwenye akaunti yako.",
      };
    }

    const admin = createAdminClient();
    let creditedAmount = 0;
    const details: Record<string, unknown>[] = [];

    for (const tx of candidates.slice(0, 5)) {
      if (tx.status !== "pending") {
        details.push({ reference: tx.reference, method: tx.method, status: tx.status, amount: tx.amount });
        continue;
      }

      if (!tx.reference || (tx.method !== "pressopay" && tx.method !== "harakapay")) {
        details.push({
          reference: tx.reference,
          method: tx.method,
          status: "pending_manual_review",
          amount: tx.amount,
          note: "Malipo ya Lipa Namba ya mkono yanathibitishwa na Admin.",
        });
        continue;
      }

      try {
        let remoteStatus: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED" = "PENDING";
        if (tx.method === "pressopay" && isPresssoConfigured()) {
          remoteStatus = (await getPresssoPaymentStatus(tx.reference)).status;
        } else if (tx.method === "harakapay" && isHarakaConfigured()) {
          remoteStatus = normalizeHarakaStatus((await getHarakaPaymentStatus(tx.reference)).payment?.status);
        }

        if ((remoteStatus === "COMPLETED" || remoteStatus === "FAILED" || remoteStatus === "CANCELLED") && admin) {
          const { data: finalStatus } = await admin.rpc("complete_gateway_deposit", {
            p_reference: tx.reference,
            p_status: remoteStatus,
          });
          if (finalStatus === "completed") creditedAmount += Number(tx.amount);
          details.push({
            reference: tx.reference,
            method: tx.method,
            gatewayStatus: remoteStatus,
            txStatus: finalStatus,
            amount: tx.amount,
          });
        } else {
          details.push({
            reference: tx.reference,
            method: tx.method,
            gatewayStatus: remoteStatus,
            txStatus: "pending",
            amount: tx.amount,
          });
        }
      } catch (err) {
        details.push({
          reference: tx.reference,
          method: tx.method,
          error: err instanceof Error ? err.message : "Imeshindikana kuwasiliana na gateway.",
        });
      }
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("balance")
      .eq("id", user.id)
      .single();

    return {
      ok: true,
      checkedCount: details.length,
      creditedAmount,
      balance: profile?.balance ?? 0,
      details,
    };
  }

  if (name === "place_order_for_user") {
    const serviceId = Number(args.service_id);
    const link = String(args.link ?? "").trim();
    const quantity = Math.round(Number(args.quantity ?? 0));

    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return { ok: false, error: "service_id si sahihi." };
    }
    if (!isValidHttpUrl(link)) {
      return { ok: false, error: "Link lazima ianze na https:// au http://." };
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { ok: false, error: "Idadi (quantity) si sahihi." };
    }

    const result = await submitOrder(supabase, { serviceId, link, quantity });
    if (result.error || !result.order) {
      return { ok: false, error: result.error ?? "Imeshindikana kuweka oda." };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("balance")
      .eq("id", user.id)
      .single();

    return {
      ok: true,
      order: result.order,
      discountPct: result.discountPct ?? 0,
      savedTzs: result.savedTzs ?? 0,
      newBalance: profile?.balance ?? 0,
    };
  }

  return { ok: false, error: `Tool haijulikani: ${name}` };
}
