"use server";

import { refresh } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isValidTzPhone, normalizeTzPhone } from "@/lib/phone";
import type { ActionState } from "@/lib/types";

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const full_name = String(formData.get("full_name") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const avatar_url = String(formData.get("avatar_url") ?? "").trim();

  if (full_name.length < 2) return { error: "Weka username yenye herufi 2 au zaidi." };

  const phone = rawPhone ? normalizeTzPhone(rawPhone) : "";
  if (phone && !isValidTzPhone(phone)) {
    return { error: "Weka namba sahihi ya simu ya Tanzania (mfano: 0712345678)." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Hujaingia kwenye akaunti." };

  if (phone) {
    const admin = createAdminClient();
    if (admin) {
      const { data: taken } = await admin
        .from("profiles")
        .select("id")
        .eq("phone", phone)
        .neq("id", user.id)
        .maybeSingle();
      if (taken) return { error: "Namba hii ya simu tayari inatumiwa na akaunti nyingine." };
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
      phone: phone || null,
      ...(avatar_url ? { avatar_url } : {}),
    },
  });

  if (authErr) return { error: authErr.message };

  refresh();
  return { ok: true, message: "Wasifu wako umehifadhiwa." };
}
