"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2, LogIn } from "lucide-react";
import { loginAction } from "../actions";
import { FormMessage } from "@/components/form-message";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, null);

  return (
    <div className="neu p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-slate-950">Karibu tena 👋</h1>
      <p className="mt-1 text-sm text-slate-600">Ingia kwa namba ya simu uliyojisajilia.</p>

      <form action={action} className="mt-6 space-y-4">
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

        <FormMessage error={state?.error} message={state?.message} />

        <button type="submit" disabled={pending} className="btn-primary w-full">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {pending ? "Inaingia..." : "Ingia"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Huna akaunti?{" "}
        <Link href="/register" className="font-bold text-emerald-700 hover:underline">
          Jisajili Bure
        </Link>
      </p>
    </div>
  );
}
