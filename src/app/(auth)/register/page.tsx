"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { registerAction } from "../actions";
import { FormMessage } from "@/components/form-message";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(registerAction, null);

  return (
    <div className="neu p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-slate-950">Fungua Akaunti</h1>
      <p className="mt-1 text-sm text-slate-600">Weka username na namba yako ya simu kuanza.</p>

      <form action={action} className="mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            required
            minLength={2}
            autoComplete="username"
            placeholder="Mfano: hussein_tz"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="phone">Namba ya Simu</label>
          <input
            id="phone"
            name="phone"
            type="tel"
            required
            autoComplete="tel"
            placeholder="0712345678"
            className="input"
          />
        </div>

        <FormMessage error={state?.error} />

        <button type="submit" disabled={pending} className="btn-primary w-full">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {pending ? "Inatengeneza akaunti..." : "Jisajili Bure"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Una akaunti tayari?{" "}
        <Link href="/login" className="font-bold text-emerald-700 hover:underline">
          Ingia
        </Link>
      </p>
    </div>
  );
}
