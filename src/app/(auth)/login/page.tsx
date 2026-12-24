"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { loginAction } from "../actions";
import { FormMessage } from "@/components/form-message";
import { GoogleAuthButton } from "@/components/google-auth-button";
import { useLanguage } from "@/components/language-provider";

export default function LoginPage() {
  const { t } = useLanguage();
  const [state, action, pending] = useActionState(loginAction, null);
  const [showPin, setShowPin] = useState(false);

  return (
    <div className="neu p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-slate-950">{t.auth.loginTitle}</h1>
      <p className="mt-1 text-sm text-slate-600">{t.auth.loginSubtitle}</p>

      <div className="mt-5">
        <GoogleAuthButton />
      </div>

      <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        <span>{t.auth.loginDivider}</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="identifier">{t.auth.identifierLabel}</label>
          <input
            id="identifier"
            name="identifier"
            required
            autoComplete="username"
            placeholder={t.auth.identifierPlaceholder}
            className="input"
          />
        </div>

        <div>
          <label className="label" htmlFor="pin">{t.auth.pinLabel}</label>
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
              aria-label={showPin ? t.auth.hidePin : t.auth.showPin}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900"
            >
              {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <FormMessage error={state?.error} message={state?.message} />

        <button type="submit" disabled={pending} className="btn-primary w-full">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          {pending ? t.auth.loginLoading : t.auth.loginBtn}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        {t.auth.noAccount}{" "}
        <Link href="/register" className="font-bold text-emerald-700 hover:underline">
          {t.auth.registerFree}
        </Link>
      </p>
    </div>
  );
}
