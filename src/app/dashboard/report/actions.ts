"use server";

import { refresh } from "next/cache";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireProfile } from "@/lib/auth";
import { isValidTzPhone, normalizeTzPhone } from "@/lib/phone";
import { recordThrottleHit } from "@/lib/rate-limit";
import {
  countReportWords,
  ISSUE_CATEGORIES,
  isAllowedScreenshotUrl,
} from "@/lib/support-reports";

export type ReportActionState = {
  ok?: boolean;
  error?: string;
  reportId?: number;
} | null;

export async function submitReportAction(
  _prev: ReportActionState,
  formData: FormData,
): Promise<ReportActionState> {
  const profile = await requireProfile();
  const admin = createAdminClient();
  if (!admin) {
    return { error: "Usanidi wa server haujakamilika (SUPABASE_SECRET_KEY)." };
  }

  const lockUntil = await recordThrottleHit(`support_report:${profile.id}`, 5, 60 * 60_000, 60 * 60_000);
  if (lockUntil > Date.now()) {
    return { error: "Umetuma ripoti nyingi kwa muda mfupi. Tafadhali subiri majibu ya awali kwanza." };
  }

  const category = String(formData.get("category") ?? "").trim();
  if (!ISSUE_CATEGORIES.some((c) => c.id === category)) {
    return { error: "Tafadhali chagua aina ya tatizo kutoka kwenye orodha." };
  }

  const description = String(formData.get("description") ?? "").trim();
  const wordCount = countReportWords(description);
  if (wordCount < 3) {
    return { error: "Tafadhali andika maelezo ya kutosha ya tatizo lako (angalau maneno 3)." };
  }
  if (wordCount >= 400) {
    return { error: "Maelezo ya tatizo lazima yawe chini ya maneno 400." };
  }

  const rawPhone = String(formData.get("contact_phone") ?? "").trim();
  let contactPhone: string | null = profile.phone ?? null;
  if (rawPhone) {
    const normalized = normalizeTzPhone(rawPhone);
    contactPhone = isValidTzPhone(normalized) ? normalized : rawPhone.slice(0, 24);
  }

  const screenshots = [
    String(formData.get("screenshot_1") ?? "").trim(),
    String(formData.get("screenshot_2") ?? "").trim(),
    String(formData.get("screenshot_3") ?? "").trim(),
  ].filter(Boolean);

  if (screenshots.length < 1) {
    return { error: "Lazima uambatanishe angalau screenshot moja (1) ya tatizo lako." };
  }
  if (screenshots.length > 3 || screenshots.some((u) => !isAllowedScreenshotUrl(u))) {
    return { error: "Picha ya screenshot si sahihi. Pakia upya kupitia fomu." };
  }

  const { data, error } = await admin
    .from("support_reports")
    .insert({
      user_id: profile.id,
      category,
      description,
      screenshots,
      contact_phone: contactPhone,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  refresh();
  return { ok: true, reportId: Number(data.id) };
}
