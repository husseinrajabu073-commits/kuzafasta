"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { loginAction } from "../actions";
import { FormMessage } from "@/components/form-message";
import { GoogleAuthButton } from "@/components/google-auth-button";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, null);
  const [showPin, setShowPin] = useState(false);

  return (
    <div className="neu p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-slate-950">Karibu tena 👋</h1>
      <p className="mt-1 text-sm text-slate-600">Chagua kuendelea na Google kwa haraka, au ingia kwa username/simu na PIN.</p>

      <div className="mt-5">
        <GoogleAuthButton />
      </div>

      <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        <span>au ingia kwa PIN</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="identifier">Username au Namba ya Simu</label>
          <input
            id="identifier"
            name="identifier"
            required
            autoComplete="username"
            placeholder="Mfano: hussein_tz au 0712345678"
            className="input"
          />
        </div>

        <div>
          <label className="label" htmlFor="pin">PIN Yako</label>
          <div className="relative">
            <input
              id="pin"
              name="pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              required
              autoComplete="current-password"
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
