"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { FormMessage } from "@/components/form-message";
import { adminLoginAction } from "./actions";

export default function AdminLoginPage() {
  const [state, action, pending] = useActionState(adminLoginAction, null);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#eef2f6] px-4 py-10">
      <div className="mb-8">
        <Logo />
      </div>

      <div className="neu w-full max-w-md p-6 sm:p-8">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-slate-950 text-emerald-400 shadow-md">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-slate-950">Admin Panel</h1>
            <p className="text-xs text-slate-500">Sehemu iliyolindwa kwa passcode</p>
          </div>
        </div>

        <form action={action} className="mt-5 space-y-4">
          <div>
            <label className="label" htmlFor="passcode">Passcode</label>
            <input
              id="passcode"
              name="passcode"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              required
              placeholder="••••"
              className="input text-center text-lg font-bold tracking-[0.5em]"
            />
          </div>

          <FormMessage error={state?.error} />

          <button type="submit" disabled={pending} className="btn-primary w-full">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
            {pending ? "Inahakiki..." : "Ingia Admin"}
          </button>
        </form>
      </div>

      <Link href="/" className="mt-8 text-sm font-medium text-slate-600 hover:text-emerald-700">
        ← Rudi Ukurasa wa Mwanzo
      </Link>
    </div>
  );
}
