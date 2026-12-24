"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { registerAction } from "../actions";
import { FormMessage } from "@/components/form-message";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(registerAction, null);
  const [showPin, setShowPin] = useState(false);

  return (
    <div className="neu p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-slate-950">Fungua Akaunti</h1>
      <p className="mt-1 text-sm text-slate-600">Weka username, namba ya simu na PIN yako ya siri kuanza.</p>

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
        <div>
          <label className="label" htmlFor="pin">PIN ya Siri (Tarakimu 4–6)</label>
          <div className="relative">
            <input
              id="pin"
              name="pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]{4,6}"
              maxLength={6}
              required
              autoComplete="new-password"
              placeholder="••••"
              className="input pr-11 tracking-[0.35em]"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-label={showPin ? "Ficha PIN" : "Onyesha PIN"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
            >
              {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">Utatumia PIN hii kuingia kwenye akaunti yako.</p>
        </div>
        <div>
          <label className="label" htmlFor="confirm_pin">Thibitisha PIN</label>
          <input
            id="confirm_pin"
            name="confirm_pin"
            type={showPin ? "text" : "password"}
            inputMode="numeric"
            pattern="[0-9]{4,6}"
            maxLength={6}
            required
            autoComplete="new-password"
            placeholder="••••"
            className="input tracking-[0.35em]"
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
