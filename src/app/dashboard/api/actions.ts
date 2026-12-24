"use server";

import { refresh } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { revokeUserApiKey, rotateUserApiKey } from "@/lib/api-keys";

export type ApiKeyFormState = {
  error?: string;
  message?: string;
  hasKey: boolean;
  apiKey: string | null;
  maskedKey: string | null;
  createdAt: string | null;
};

export async function apiKeyFormAction(
  prev: ApiKeyFormState,
  formData: FormData,
): Promise<ApiKeyFormState> {
  const intent = String(formData.get("intent") ?? "generate");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ...prev, error: "Hujaingia kwenye akaunti.", message: undefined };
  }

  if (intent === "revoke") {
    const res = await revokeUserApiKey(user.id);
    if (res.error) {
      return { ...prev, error: res.error, message: undefined };
    }
    refresh();
    return {
      hasKey: false,
      apiKey: null,
      maskedKey: null,
      createdAt: null,
      message: "API Key imefutwa.",
    };
  }

  const res = await rotateUserApiKey(user.id);
  if (res.error) {
    return { ...prev, error: res.error, message: undefined };
  }

  refresh();
  return {
    hasKey: true,
    apiKey: res.apiKey,
    maskedKey: res.maskedKey,
    createdAt: res.createdAt,
    message: "API Key mpya imeundwa. Ya zamani imezimwa.",
  };
}
