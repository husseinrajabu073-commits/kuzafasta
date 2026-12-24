"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isValidTzPhone, normalizeTzPhone } from "@/lib/phone";
import { hashPin, isValidPin, verifyPin } from "@/lib/pin";
import type { ActionState } from "@/lib/types";

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const full_name = String(formData.get("full_name") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const avatar_url = String(formData.get("avatar_url") ?? "").trim();

  if (full_name.length < 2) return { error: "Weka username yenye herufi 2 au zaidi." };
  if (/^\d+$/.test(full_name)) return { error: "Username lazima iwe na herufi (isiwe namba tupu)." };

  const phone = rawPhone ? normalizeTzPhone(rawPhone) : "";
  if (phone && !isValidTzPhone(phone)) {
    return { error: "Weka namba sahihi ya simu ya Tanzania (mfano: 0712345678)." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Hujaingia kwenye akaunti." };

  const admin = createAdminClient();
  if (admin) {
    const [{ data: takenPhone }, { data: takenUsername }] = await Promise.all([
      phone
        ? admin.from("profiles").select("id").eq("phone", phone).neq("id", user.id).maybeSingle()
        : Promise.resolve({ data: null }),
      admin.from("profiles").select("id").ilike("full_name", full_name).neq("id", user.id).limit(1),
    ]);
    if (takenPhone) return { error: "Namba hii ya simu tayari inatumiwa na akaunti nyingine." };
    if (takenUsername && takenUsername.length > 0) {
      return { error: "Username hii tayari inatumiwa na akaunti nyingine." };
    }
  }

  const { error: dbErr } = await supabase
    .from("profiles")
    .update({ full_name, phone: phone || null })
    .eq("id", user.id);

  if (dbErr) return { error: dbErr.message };

  const { error: authErr } = await supabase.auth.updateUser({
    data: {
      full_name,
      username: full_name,
      phone: phone || null,
      ...(avatar_url ? { avatar_url } : {}),
    },
  });

  if (authErr) return { error: authErr.message };

  refresh();
  return { ok: true, message: "Wasifu wako umehifadhiwa." };
}

export async function changePinAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const currentPin = String(formData.get("current_pin") ?? "").trim();
  const newPin = String(formData.get("new_pin") ?? "").trim();
  const confirmPin = String(formData.get("confirm_pin") ?? "").trim();

  if (!isValidPin(newPin)) {
    return { error: "PIN mpya lazima iwe tarakimu 4 hadi 6 (namba pekee)." };
  }
  if (newPin !== confirmPin) {
    return { error: "PIN mpya hazifanani. Hakikisha umezirudia kwa usahihi." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Hujaingia kwenye akaunti." };

  const admin = createAdminClient();
  if (!admin) return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };

  const { data: authData, error: fetchErr } = await admin.auth.admin.getUserById(user.id);
  if (fetchErr || !authData.user) {
    return { error: "Imeshindikana kupata taarifa za akaunti." };
  }

  const appMeta = (authData.user.app_metadata ?? {}) as Record<string, unknown>;
  const existingHash = typeof appMeta.pin_hash === "string" ? appMeta.pin_hash : undefined;

  if (existingHash && !verifyPin(currentPin, existingHash)) {
    return { error: "PIN yako ya sasa si sahihi." };
  }

  const { error: updErr } = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: {
      ...appMeta,
      pin_hash: hashPin(newPin),
    },
  });

  if (updErr) return { error: updErr.message };

  refresh();
  return { ok: true, message: "PIN yako imebadilishwa kikamilifu." };
}

export async function deleteAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const confirmWord = String(formData.get("confirm_word") ?? "").trim().toUpperCase();
  const pin = String(formData.get("pin") ?? "").trim();

  if (confirmWord !== "FUTA") {
    return { error: "Andika neno FUTA kwa herufi kubwa ili kuthibitisha kufuta akaunti." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Hujaingia kwenye akaunti." };

  const admin = createAdminClient();
  if (!admin) return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };

  const { data: authData } = await admin.auth.admin.getUserById(user.id);
  const existingHash = authData.user?.app_metadata?.pin_hash as string | undefined;

  if (existingHash && !verifyPin(pin, existingHash)) {
    return { error: "PIN si sahihi. Weka PIN yako sahihi kufuta akaunti." };
  }

  const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
  if (delErr) {
    return { error: delErr.message };
  }

  await supabase.auth.signOut();
  redirect("/login");
}
