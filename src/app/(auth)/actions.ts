"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { isValidTzPhone, normalizeTzPhone, phoneToAuthEmail } from "@/lib/phone";
import { hashPin, isValidPin, verifyPin } from "@/lib/pin";
import { applyReferralForNewUser, ensureUserReferralCode } from "@/lib/affiliate";
import {
  clearThrottle,
  getRequestIp,
  isThrottled,
  recordThrottleHit,
} from "@/lib/rate-limit";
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

  const rawIdentifier = String(formData.get("identifier") ?? "").trim();
  const pin = String(formData.get("pin") ?? "").trim();

  if (rawIdentifier.length < 2) {
    return { error: "Weka username au namba yako ya simu." };
  }
  if (!isValidPin(pin)) {
    return { error: "Weka PIN sahihi ya tarakimu 4." };
  }

  const ip = await getRequestIp();
  const normalizedPhone = normalizeTzPhone(rawIdentifier);
  const isPhone = isValidTzPhone(normalizedPhone);
  const acctKey = `u_login:acct:${(isPhone ? normalizedPhone : rawIdentifier.toLowerCase()).slice(0, 48)}`;
  const ipKey = `u_login:ip:${ip}`;

  const [ipCheck, acctCheck] = await Promise.all([isThrottled(ipKey), isThrottled(acctKey)]);
  if (ipCheck.blocked || acctCheck.blocked) {
    const mins = Math.max(ipCheck.waitMins, acctCheck.waitMins);
    return { error: `Majaribio mengi yasiyo sahihi. Jaribu tena baada ya dakika ${mins}.` };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };
  }

  let profile: { id: string; email: string | null } | null = null;
  if (isPhone) {
    const { data } = await admin
      .from("profiles")
      .select("id, email")
      .eq("phone", normalizedPhone)
      .maybeSingle();
    profile = data;
  } else {
    const { data } = await admin
      .from("profiles")
      .select("id, email")
      .ilike("full_name", rawIdentifier)
      .limit(2);
    if (data && data.length > 1) {
      return { error: "Kuna akaunti zaidi ya moja zenye jina hilo. Ingia kwa namba ya simu." };
    }
    profile = data?.[0] ?? null;
  }

  if (!profile) {
    await Promise.all([
      recordThrottleHit(ipKey, 12, 15 * 60_000),
      recordThrottleHit(acctKey, 5, 15 * 60_000),
    ]);
    await new Promise((r) => setTimeout(r, 350));
    return { error: "Username, namba ya simu au PIN si sahihi." };
  }

  const { data: authData } = await admin.auth.admin.getUserById(profile.id);
  const storedHash = authData.user?.app_metadata?.pin_hash as string | undefined;
  const providers = Array.isArray(authData.user?.app_metadata?.providers)
    ? (authData.user?.app_metadata?.providers as string[])
    : [];

  if (!storedHash) {
    if (providers.includes("google") || authData.user?.app_metadata?.provider === "google") {
      return {
        error: "Akaunti hii ilisajiliwa kwa Google. Tumia kitufe cha 'Endelea na Google' hapo juu, au weka PIN ndani ya Wasifu Wangu.",
      };
    }
    return {
      error: "Akaunti hii ya zamani bado haijawekewa PIN. Wasiliana na Admin au fungua akaunti mpya.",
    };
  }

  if (!verifyPin(pin, storedHash)) {
    const [ipLock, acctLock] = await Promise.all([
      recordThrottleHit(ipKey, 12, 15 * 60_000),
      recordThrottleHit(acctKey, 5, 15 * 60_000),
    ]);
    await new Promise((r) => setTimeout(r, 350));
    const maxLock = Math.max(ipLock, acctLock);
    if (maxLock > Date.now()) {
      const mins = Math.max(1, Math.ceil((maxLock - Date.now()) / 60_000));
      return { error: `Umejaribu PIN kimakosa mara nyingi. Subiri dakika ${mins}.` };
    }
    return { error: "Username, namba ya simu au PIN si sahihi." };
  }

  await clearThrottle([ipKey, acctKey]);

  const err = await signInByEmailWithoutPassword(
    profile.email || authData.user?.email || phoneToAuthEmail(normalizedPhone),
  );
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
  const pin = String(formData.get("pin") ?? "").trim();
  const confirmPin = String(formData.get("confirm_pin") ?? "").trim();
  const phone = normalizeTzPhone(rawPhone);

  if (username.length < 2) {
    return { error: "Weka username yenye herufi 2 au zaidi." };
  }
  if (/^\d+$/.test(username)) {
    return { error: "Username lazima iwe na herufi (isiwe namba tupu)." };
  }
  if (!isValidTzPhone(phone)) {
    return { error: "Weka namba sahihi ya simu ya Tanzania (mfano: 0712345678)." };
  }
  if (!isValidPin(pin)) {
    return { error: "PIN lazima iwe tarakimu 4 (namba pekee, mfano 4829)." };
  }
  if (pin !== confirmPin) {
    return { error: "PIN ulizoingiza hazifanani. Hakikisha umezirudia kwa usahihi." };
  }

  const ip = await getRequestIp();
  const regKey = `u_reg:ip:${ip}`;
  const regCheck = await isThrottled(regKey);
  if (regCheck.blocked) {
    return { error: `Maombi mengi ya usajili. Jaribu tena baada ya dakika ${regCheck.waitMins}.` };
  }

  const admin = createAdminClient();
  if (!admin) {
    return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };
  }

  const [{ data: duplicatePhone }, { data: duplicateUsername }] = await Promise.all([
    admin.from("profiles").select("id").eq("phone", phone).maybeSingle(),
    admin.from("profiles").select("id").ilike("full_name", username).limit(1),
  ]);

  if (duplicatePhone) {
    return { error: "Namba hii ya simu tayari imesajiliwa. Ingia badala yake." };
  }
  if (duplicateUsername && duplicateUsername.length > 0) {
    return { error: "Username hii tayari inatumiwa na mtu mwingine. Chagua nyingine." };
  }

  await recordThrottleHit(regKey, 6, 30 * 60_000);

  const authEmail = phoneToAuthEmail(phone);
  const pinHash = hashPin(pin);

  const { data: createdData, error: createErr } = await admin.auth.admin.createUser({
    email: authEmail,
    email_confirm: true,
    app_metadata: {
      pin_hash: pinHash,
    },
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

  if (createdData.user?.id) {
    await Promise.all([
      ensureUserReferralCode(createdData.user.id, username).catch(() => null),
      applyReferralForNewUser(createdData.user.id, null, phone).catch(() => null),
    ]);
  }

  const err = await signInByEmailWithoutPassword(authEmail);
  if (err) {
    return { error: "Akaunti imeundwa, tafadhali ingia kwa username/namba yako na PIN." };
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
