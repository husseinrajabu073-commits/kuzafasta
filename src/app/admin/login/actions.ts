"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { attemptAdminLogin } from "@/lib/admin-auth";
import type { ActionState } from "@/lib/types";

export async function adminLoginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const passcode = String(formData.get("passcode") ?? "").trim();
  if (!passcode) {
    return { error: "Weka passcode ya Admin." };
  }

  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  const realIp = h.get("x-real-ip");
  const clientIp = (forwarded?.split(",")[0] ?? realIp ?? "local").trim();

  const res = await attemptAdminLogin(passcode, clientIp);
  if (!res.ok) {
    return { error: res.error };
  }

  redirect("/admin");
}
