"use server";

import { refresh } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import type { ActionState } from "@/lib/types";

export async function requestDepositAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const method = String(formData.get("method") ?? "");
  const amount = Number(formData.get("amount") ?? 0);
  const reference = String(formData.get("reference") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const proofUrl = String(formData.get("proof_url") ?? "").trim();

  if (!amount || amount < 1000) return { error: "Kiasi cha chini ni TZS 1,000." };
  if (reference.length < 6) return { error: "Weka Transaction ID sahihi kutoka kwenye SMS ya malipo." };

  const supabase = await createClient();
  const { data: tx, error } = await supabase.rpc("request_deposit", {
    p_method: method,
    p_amount: amount,
    p_reference: reference,
    p_phone: phone,
  });
  if (error) return { error: error.message };

  if (proofUrl && tx?.id) {
    const admin = createAdminClient();
    if (admin) {
      await admin.from("transactions").update({ proof_url: proofUrl }).eq("id", tx.id);
    }
  }

  refresh();
  return {
    ok: true,
    message: "Ombi limepokelewa! Salio litaongezwa baada ya Transaction ID kuthibitishwa (kwa kawaida ndani ya dakika 5-30).",
  };
}
