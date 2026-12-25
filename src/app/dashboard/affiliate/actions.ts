"use server";

import { refresh } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { MIN_AFFILIATE_TRANSFER_TZS, MIN_AFFILIATE_WITHDRAW_TZS } from "@/lib/affiliate";
import { isMobileMoneyTzPhone, normalizeTzPhone } from "@/lib/phone";
import { isThrottled, recordThrottleHit } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/types";

export async function transferAffiliateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const amount = Math.round(Number(formData.get("transfer_tzs") ?? formData.get("amount") ?? 0));
  if (!Number.isFinite(amount) || amount < MIN_AFFILIATE_TRANSFER_TZS) {
    return { error: `Kiasi cha chini kuhamishia wallet ni TZS ${MIN_AFFILIATE_TRANSFER_TZS}.` };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Hujaingia kwenye akaunti." };

  const throttleKey = `aff_tx:user:${user.id}`;
  const check = await isThrottled(throttleKey);
  if (check.blocked) {
    return { error: `Maombi mengi kwa haraka. Subiri dakika ${check.waitMins} kisha jaribu tena.` };
  }
  await recordThrottleHit(throttleKey, 8, 5 * 60_000, 5 * 60_000);

  const admin = createAdminClient();
  if (!admin) return { error: "Usanidi wa server haujakamilika." };

  const { data: prof } = await admin
    .from("profiles")
    .select("affiliate_balance")
    .eq("id", user.id)
    .maybeSingle();

  const currentBal = Number(prof?.affiliate_balance ?? 0);
  if (currentBal < amount) {
    return {
      error: `Huna salio la kutosha (Salio lako la kamisheni ni TZS ${currentBal.toLocaleString("en-US")}).`,
    };
  }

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
  const amount = Math.round(Number(formData.get("withdraw_tzs") ?? formData.get("amount") ?? 0));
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

  const throttleKey = `aff_wd:user:${user.id}`;
  const check = await isThrottled(throttleKey);
  if (check.blocked) {
    return { error: `Maombi mengi kwa haraka. Subiri dakika ${check.waitMins} kisha jaribu tena.` };
  }
  await recordThrottleHit(throttleKey, 5, 10 * 60_000, 10 * 60_000);

  const admin = createAdminClient();
  if (!admin) return { error: "Usanidi wa server haujakamilika." };

  const { data: prof } = await admin
    .from("profiles")
    .select("affiliate_balance")
    .eq("id", user.id)
    .maybeSingle();

  const currentBal = Number(prof?.affiliate_balance ?? 0);
  if (currentBal < amount) {
    return {
      error: `Huna salio la kutosha (Salio lako la kamisheni ni TZS ${currentBal.toLocaleString("en-US")}).`,
    };
  }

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
