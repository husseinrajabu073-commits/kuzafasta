"use server";

import { refresh } from "next/cache";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireProfile } from "@/lib/auth";
import {
  CHILD_PANEL_CURRENCIES,
  CHILD_PANEL_MONTHLY_TZS,
  normalizeChildPanelDomain,
} from "@/lib/child-panels";
import { recordThrottleHit } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/types";

export async function orderChildPanelAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireProfile();
  const admin = createAdminClient();
  if (!admin) {
    return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };
  }

  const lockUntil = await recordThrottleHit(`child_panel:${profile.id}`, 6, 15 * 60_000, 15 * 60_000);
  if (lockUntil > Date.now()) {
    return { error: "Maombi mengi sana kwa muda mfupi. Tafadhali subiri dakika chache." };
  }

  const rawDomain = String(formData.get("domain") ?? "");
  const domain = normalizeChildPanelDomain(rawDomain);
  if (!domain) {
    return {
      error: "Weka jina sahihi la domain yako (mfano: duka-lako.com) bila http:// au nafasi.",
    };
  }

  const currency = String(formData.get("currency") ?? "TZS").trim().toUpperCase();
  if (!CHILD_PANEL_CURRENCIES.some((c) => c.code === currency)) {
    return { error: "Chagua sarafu halali kutoka kwenye orodha." };
  }

  const adminUsername = String(formData.get("admin_username") ?? "").trim();
  if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(adminUsername)) {
    return {
      error: "Jina la Admin lazima liwe herufi au namba 3 hadi 40 bila nafasi.",
    };
  }

  const adminPassword = String(formData.get("admin_password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");
  if (adminPassword.length < 6) {
    return { error: "Nenosiri la Admin lazima liwe na angalau herufi 6." };
  }
  if (adminPassword !== confirmPassword) {
    return { error: "Nenosiri la Admin na uthibitisho wake havifanani." };
  }

  if (formData.get("confirm_terms") !== "on") {
    return {
      error: `Kubali kuwa ${CHILD_PANEL_MONTHLY_TZS.toLocaleString("en-US")}/mwezi ikatwe kwenye wallet yako kabla ya kutuma ombi.`,
    };
  }

  if (Number(profile.balance) < CHILD_PANEL_MONTHLY_TZS) {
    return {
      error: `Salio halitoshi. Unahitaji angalau TZS ${CHILD_PANEL_MONTHLY_TZS.toLocaleString("en-US")} kwenye wallet yako.`,
    };
  }

  const { error } = await admin.rpc("order_child_panel", {
    p_user_id: profile.id,
    p_domain: domain,
    p_currency: currency,
    p_admin_username: adminUsername,
    p_admin_password: adminPassword,
  });

  if (error) {
    return { error: error.message };
  }

  refresh();
  return {
    ok: true,
    message: `Ombi la Child Panel (${domain}) limepokelewa! TZS ${CHILD_PANEL_MONTHLY_TZS.toLocaleString("en-US")} imekatwa kutoka kwenye wallet yako na Admin atakamilisha maandalizi.`,
  };
}

export async function renewChildPanelAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireProfile();
  const admin = createAdminClient();
  if (!admin) {
    return { error: "Usanidi wa server haujakamilika." };
  }

  const panelId = Number(formData.get("panel_id") ?? 0);
  if (!Number.isInteger(panelId) || panelId <= 0) {
    return { error: "Child Panel si sahihi." };
  }

  const { error } = await admin.rpc("renew_child_panel", {
    p_user_id: profile.id,
    p_panel_id: panelId,
  });

  if (error) {
    return { error: error.message };
  }

  refresh();
  return {
    ok: true,
    message: `Muda wa Child Panel umeongezwa kwa siku 30 (+TZS ${CHILD_PANEL_MONTHLY_TZS.toLocaleString("en-US")}).`,
  };
}
