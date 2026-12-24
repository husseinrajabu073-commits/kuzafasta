"use server";

import { redirect } from "next/navigation";
import { attemptAdminLogin } from "@/lib/admin-auth";
import { getRequestIp } from "@/lib/rate-limit";
import type { ActionState } from "@/lib/types";

export async function adminLoginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const passcode = String(formData.get("passcode") ?? "").trim();
  if (!passcode) {
    return { error: "Weka passcode ya Admin." };
  }

  const clientIp = await getRequestIp();

  const res = await attemptAdminLogin(passcode, clientIp);
  if (!res.ok) {
    return { error: res.error };
  }

  redirect("/admin");
}
