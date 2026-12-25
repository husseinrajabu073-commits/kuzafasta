"use server";

import { refresh } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { MIN_AFFILIATE_TRANSFER_TZS, MIN_AFFILIATE_WITHDRAW_TZS } from "@/lib/affiliate";
import { isMobileMoneyTzPhone, normalizeTzPhone } from "@/lib/phone";
import type { ActionState } from "@/lib/types";

export async function transferAffiliateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const amount = Math.round(Number(formData.get("amount") ?? 0));
  if (!Number.isFinite(amount) || amount < MIN_AFFILIATE_TRANSFER_TZS) {
    return { error: `Kiasi cha chini kuhamishia wallet ni TZS ${MIN_AFFILIATE_TRANSFER_TZS}.` };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Hujaingia kwenye akaunti." };

  const admin = createAdminClient();
  if (!admin) return { error: "Usanidi wa server haujakamilika." };

  const { error } = await admin.rpc("transfer_affiliate_to_wallet", {
    p_user_id: user.id,
    p_amount: amount,
  });

  if (error) return { error: error.message };

  refresh();
  return {
    ok: true,
    message: `TZS ${amount.toLocaleString("en-US")} imehamishiwa kwenye Wallet yako ya Kuzafasta!`,
  };
}

export async function withdrawAffiliateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const amount = Math.round(Number(formData.get("amount") ?? 0));
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const phone = normalizeTzPhone(rawPhone);

  if (!Number.isFinite(amount) || amount < MIN_AFFILIATE_WITHDRAW_TZS) {
    return {
      error: `Kiasi cha chini kutoa kwa Mobile Money ni TZS ${MIN_AFFILIATE_WITHDRAW_TZS.toLocaleString("en-US")}.`,
    };
  }
  if (!isMobileMoneyTzPhone(phone)) {
    return {
      error: "Weka namba sahihi ya Mobile Money (M-Pesa, Airtel Money, Mixx by Yas au HaloPesa).",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Hujaingia kwenye akaunti." };

  const admin = createAdminClient();
  if (!admin) return { error: "Usanidi wa server haujakamilika." };

  const { error } = await admin.rpc("request_affiliate_withdraw", {
    p_user_id: user.id,
    p_amount: amount,
    p_phone: phone,
  });

  if (error) return { error: error.message };

  refresh();
  return {
    ok: true,
    message: `Ombi la kutoa TZS ${amount.toLocaleString("en-US")} kwenda ${phone} limetumwa kwa Admin!`,
  };
}
