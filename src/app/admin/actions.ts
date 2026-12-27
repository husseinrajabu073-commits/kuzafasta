"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { clearAdminSession, getAdminDb } from "@/lib/admin-auth";
import { processAffiliateCommissionForOrder } from "@/lib/affiliate";
import { revokeUserApiKey } from "@/lib/api-keys";
import { hashPin, isValidPin } from "@/lib/pin";
import {
  getPricingConfig,
  savePricingConfig,
  syncServiceMarginBaseline,
  syncServicePricesWithJap,
} from "@/lib/pricing-guard";
import { syncPendingGatewayDeposits } from "@/lib/smm-sync";
import type { ActionState } from "@/lib/types";

const PLATFORMS = ["instagram", "tiktok", "youtube", "facebook", "x", "telegram", "website"];

export async function adminLogoutAction() {
  await clearAdminSession();
  redirect("/admin/login");
}

export async function adjustBalanceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const db = await getAdminDb();
  const userId = String(formData.get("user_id") ?? "");
  const amount = Number(formData.get("amount") ?? 0);
  const note = String(formData.get("note") ?? "");
  if (!amount) return { error: "Weka kiasi (chanya kuongeza, hasi kupunguza)." };

  const { error } = await db.rpc("admin_adjust_balance", { p_user_id: userId, p_amount: amount, p_note: note });
  if (error) return { error: error.message };
  refresh();
  return { ok: true, message: "Salio limesasishwa." };
}

export async function adminSetUserPinAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const db = await getAdminDb();
  const userId = String(formData.get("user_id") ?? "").trim();
  const pin = String(formData.get("pin") ?? "").trim();
  if (!userId) return { error: "Mtumiaji hapatikani." };
  if (!isValidPin(pin)) return { error: "PIN lazima iwe tarakimu 4." };

  const { data: authData, error: fetchErr } = await db.auth.admin.getUserById(userId);
  if (fetchErr || !authData.user) return { error: "Mtumiaji hapatikani kwenye Auth." };

  const appMeta = (authData.user.app_metadata ?? {}) as Record<string, unknown>;
  const { error } = await db.auth.admin.updateUserById(userId, {
    app_metadata: {
      ...appMeta,
      pin_hash: hashPin(pin),
    },
  });
  if (error) return { error: error.message };

  refresh();
  return { ok: true, message: "PIN mpya imewekwa." };
}

export async function reviewDepositAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id"));
  const approve = formData.get("approve") === "1";
  await db.rpc("admin_review_deposit", { p_tx_id: id, p_approve: approve });
  refresh();
}

export async function syncGatewayDepositsAction() {
  await getAdminDb();
  await syncPendingGatewayDeposits(undefined, 0);
  refresh();
}

export async function updateOrderStatusAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status"));
  const remainsRaw = formData.get("remains");
  const remains = remainsRaw ? Number(remainsRaw) : null;
  await db.rpc("admin_update_order_status", { p_order_id: id, p_status: status, p_remains: remains });
  if (status === "completed") {
    await processAffiliateCommissionForOrder(id).catch(() => null);
  }
  refresh();
}

export async function reviewAffiliatePayoutAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id"));
  const approve = formData.get("approve") === "1";
  const note = String(formData.get("note") ?? "").trim() || null;
  await db.rpc("admin_review_affiliate_payout", {
    p_payout_id: id,
    p_approve: approve,
    p_note: note,
  });
  refresh();
}

function parseService(formData: FormData) {
  const platform = String(formData.get("platform") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const rate = Number(formData.get("rate_per_1000"));
  const min = Number(formData.get("min_quantity"));
  const max = Number(formData.get("max_quantity"));
  if (!PLATFORMS.includes(platform)) return { error: "Chagua mtandao sahihi." } as const;
  if (!name) return { error: "Weka jina la huduma." } as const;
  if (!(rate >= 0)) return { error: "Bei si sahihi." } as const;
  if (!(min > 0) || !(max >= min)) return { error: "Min/Max si sahihi." } as const;
  return {
    data: {
      platform,
      name,
      description: String(formData.get("description") ?? "").trim() || null,
      rate_per_1000: rate,
      min_quantity: min,
      max_quantity: max,
      provider_service_id: String(formData.get("provider_service_id") ?? "").trim() || null,
      is_active: formData.get("is_active") === "on",
    },
  } as const;
}

export async function saveServiceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const db = await getAdminDb();
  const parsed = parseService(formData);
  if ("error" in parsed) return { error: parsed.error };

  const id = formData.get("id");
  const { data: saved, error } = id
    ? await db.from("services").update(parsed.data).eq("id", Number(id)).select("id").single()
    : await db.from("services").insert(parsed.data).select("id").single();
  if (error) return { error: error.message };

  if (saved?.id) {
    await syncServiceMarginBaseline(
      saved.id,
      parsed.data.rate_per_1000,
      parsed.data.provider_service_id,
    );
  }
  updateTag("active-services");
  refresh();
  return { ok: true, message: id ? "Huduma imesasishwa." : "Huduma imeongezwa." };
}

export async function deleteServiceAction(formData: FormData) {
  const db = await getAdminDb();
  await db.from("services").delete().eq("id", Number(formData.get("id")));
  updateTag("active-services");
  refresh();
}

export async function savePricingConfigAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getAdminDb();
  const usdToTzs = Number(formData.get("usd_to_tzs"));
  const minProfitPct = Number(formData.get("min_profit_pct"));
  const resellerDiscountPct = Number(formData.get("reseller_discount_pct"));
  const resellerMinProfitPct = Number(formData.get("reseller_min_profit_pct"));
  const autoSyncPrices = formData.get("auto_sync_prices") === "on";

  const res = await savePricingConfig({
    usdToTzs,
    minProfitPct,
    autoSyncPrices,
    resellerDiscountPct,
    resellerMinProfitPct,
  });
  if (!res.ok) return { error: res.error ?? "Imeshindikana kuhifadhi mipangilio." };

  updateTag("pricing-config");
  let synced = 0;
  if (autoSyncPrices) {
    const syncRes = await syncServicePricesWithJap({ force: true });
    synced = syncRes.updated;
    updateTag("active-services");
  }

  refresh();
  return {
    ok: true,
    message:
      synced > 0
        ? `Mipangilio imehifadhiwa na huduma ${synced} zimesasishwa bei papo hapo.`
        : "Mipangilio ya USD na faida imehifadhiwa.",
  };
}

export async function applySingleServicePriceAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id"));
  const rate = Number(formData.get("rate_per_1000"));
  if (!id || !(rate > 0)) return;
  const { data } = await db
    .from("services")
    .update({ rate_per_1000: rate })
    .eq("id", id)
    .select("provider_service_id")
    .single();
  if (data) {
    await syncServiceMarginBaseline(id, rate, data.provider_service_id);
  }
  updateTag("active-services");
  refresh();
}

export async function revokeResellerApiKeyAction(formData: FormData) {
  await getAdminDb();
  const userId = String(formData.get("user_id") ?? "").trim();
  if (!userId) return;
  await revokeUserApiKey(userId);
  refresh();
}

export async function saveResellerSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getAdminDb();
  const current = await getPricingConfig(true);
  const resellerDiscountPct = Number(formData.get("reseller_discount_pct"));
  const resellerMinProfitPct = Number(formData.get("reseller_min_profit_pct"));

  const res = await savePricingConfig({
    ...current,
    resellerDiscountPct,
    resellerMinProfitPct,
  });
  if (!res.ok) return { error: res.error ?? "Imeshindikana kuhifadhi mipangilio ya Reseller API." };

  updateTag("pricing-config");
  refresh();
  return { ok: true, message: "Mipangilio ya Reseller API imehifadhiwa." };
}

export async function updateSupportReportAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status") ?? "").trim();
  const adminReply = String(formData.get("admin_reply") ?? "").trim() || null;

  if (!Number.isInteger(id) || id <= 0) return;
  if (!["pending", "in_review", "resolved", "dismissed"].includes(status)) return;

  await db
    .from("support_reports")
    .update({
      status,
      admin_reply: adminReply,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  refresh();
}

export async function updateChildPanelAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id"));
  const status = String(formData.get("status") ?? "").trim();
  const adminNote = String(formData.get("admin_note") ?? "").trim() || null;

  if (!Number.isInteger(id) || id <= 0) return;
  if (!["pending", "active", "suspended", "cancelled"].includes(status)) return;

  const { data: current } = await db
    .from("child_panels")
    .select("expires_at")
    .eq("id", id)
    .single();

  let expiresAt = current?.expires_at ?? null;
  if (status === "active" && (!expiresAt || new Date(expiresAt).getTime() <= Date.now())) {
    expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
  }

  await db
    .from("child_panels")
    .update({
      status,
      admin_note: adminNote,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  refresh();
}

export async function saveAiKnowledgeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const db = await getAdminDb();
  const id = Number(formData.get("id") ?? 0);
  const logId = Number(formData.get("log_id") ?? 0);
  const topic = String(formData.get("topic") ?? "").trim();
  const rawKeywords = String(formData.get("keywords") ?? "").trim();
  const answer = String(formData.get("answer") ?? "").trim();
  const imageUrl = String(formData.get("image_url") ?? "").trim() || null;
  const transcript = String(formData.get("transcript") ?? "").trim() || null;

  if (!topic) return { error: "Weka mada au swali la mafunzo." };
  if (!answer) return { error: "Weka jibu rasmi ambalo AI atatoa." };

  const keywords = rawKeywords
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20);

  if (keywords.length === 0) {
    for (const w of topic.toLowerCase().split(/\s+/)) {
      if (w.length >= 4) keywords.push(w);
    }
  }

  const payload = {
    topic: topic.slice(0, 200),
    keywords,
    answer: answer.slice(0, 3000),
    image_url: imageUrl,
    transcript: transcript ? transcript.slice(0, 2000) : null,
    is_active: true,
    source: "admin",
    updated_at: new Date().toISOString(),
  };

  const { error } =
    id > 0
      ? await db.from("ai_knowledge").update(payload).eq("id", id)
      : await db.from("ai_knowledge").insert(payload);

  if (error) return { error: error.message };

  if (logId > 0) {
    await db
      .from("ai_chat_logs")
      .update({ reviewed: true, needs_review: false })
      .eq("id", logId);
  }

  updateTag("ai-knowledge");
  refresh();
  return { ok: true, message: id > 0 ? "Mafunzo ya AI yamesasishwa." : "Kuzafasta AI amefundishwa!" };
}

export async function toggleAiKnowledgeAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id") ?? 0);
  const nextActive = formData.get("next_active") === "1";
  if (!id) return;
  await db
    .from("ai_knowledge")
    .update({ is_active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", id);
  updateTag("ai-knowledge");
  refresh();
}

export async function deleteAiKnowledgeAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id") ?? 0);
  if (!id) return;
  await db.from("ai_knowledge").delete().eq("id", id);
  updateTag("ai-knowledge");
  refresh();
}

export async function markAiLogReviewedAction(formData: FormData) {
  const db = await getAdminDb();
  const id = Number(formData.get("id") ?? 0);
  if (!id) return;
  await db
    .from("ai_chat_logs")
    .update({ reviewed: true, needs_review: false })
    .eq("id", id);
  refresh();
}
