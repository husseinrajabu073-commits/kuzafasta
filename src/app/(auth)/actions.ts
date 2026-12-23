"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { isValidTzPhone, normalizeTzPhone, phoneToAuthEmail } from "@/lib/phone";
import type { ActionState } from "@/lib/types";

async function signInByEmailWithoutPassword(email: string) {
  const admin = createAdminClient();
  if (!admin) {
    return "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY).";
  }

  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });

  const tokenHash = linkData?.properties?.hashed_token;
  if (linkErr || !tokenHash) {
    return linkErr?.message ?? "Imeshindikana kuanzisha kikao cha kuingia.";
  }

  const supabase = await createClient();
  const { error: otpErr } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "magiclink",
  });

  if (otpErr) {
    return otpErr.message;
  }

  return null;
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase bado haijaunganishwa. Weka key kwenye .env.local." };
  }

  const rawPhone = String(formData.get("phone") ?? "").trim();
  const phone = normalizeTzPhone(rawPhone);

  if (!isValidTzPhone(phone)) {
    return { error: "Weka namba sahihi ya simu (mfano: 0712345678)." };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };
  }

  const { data: existing } = await admin
    .from("profiles")
    .select("email")
    .eq("phone", phone)
    .maybeSingle();

  if (!existing) {
    return { error: "Namba hii ya simu haijasajiliwa. Tafadhali jisajili kwanza." };
  }

  const err = await signInByEmailWithoutPassword(existing.email || phoneToAuthEmail(phone));
  if (err) {
    return { error: "Imeshindikana kuingia. Jaribu tena." };
  }

  redirect("/dashboard");
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase bado haijaunganishwa. Weka key kwenye .env.local." };
  }

  const username = String(formData.get("username") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const phone = normalizeTzPhone(rawPhone);

  if (username.length < 2) {
    return { error: "Weka username yenye herufi 2 au zaidi." };
  }
  if (!isValidTzPhone(phone)) {
    return { error: "Weka namba sahihi ya simu ya Tanzania (mfano: 0712345678)." };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };
  }

  const { data: duplicatePhone } = await admin
    .from("profiles")
    .select("id")
    .eq("phone", phone)
    .maybeSingle();

  if (duplicatePhone) {
    return { error: "Namba hii ya simu tayari imesajiliwa. Ingia badala yake." };
  }

  const authEmail = phoneToAuthEmail(phone);

  const { error: createErr } = await admin.auth.admin.createUser({
    email: authEmail,
    email_confirm: true,
    user_metadata: {
      full_name: username,
      username,
      phone,
    },
  });

  if (createErr) {
    const msg = createErr.message.toLowerCase();
    if (msg.includes("already") || msg.includes("registered")) {
      return { error: "Namba hii ya simu tayari imesajiliwa. Ingia badala yake." };
    }
    return { error: createErr.message };
  }

  const err = await signInByEmailWithoutPassword(authEmail);
  if (err) {
    return { error: "Akaunti imeundwa, tafadhali ingia kwa namba yako ya simu." };
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
