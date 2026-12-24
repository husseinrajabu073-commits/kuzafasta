"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { registerAction } from "../actions";
import { FormMessage } from "@/components/form-message";
import { GoogleAuthButton } from "@/components/google-auth-button";
import { useLanguage } from "@/components/language-provider";

export default function RegisterPage() {
  const { t } = useLanguage();
  const [state, action, pending] = useActionState(registerAction, null);
  const [showPin, setShowPin] = useState(false);

  return (
    <div className="neu p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold text-slate-950">{t.auth.regTitle}</h1>
      <p className="mt-1 text-sm text-slate-600">{t.auth.regSubtitle}</p>

      <div className="mt-5">
        <GoogleAuthButton />
      </div>

      <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        <span>{t.auth.regDivider}</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <form action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="username">{t.auth.usernameLabel}</label>
          <input
            id="username"
            name="username"
            required
            minLength={2}
            autoComplete="username"
            placeholder={t.auth.usernamePlaceholder}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="phone">{t.auth.phoneLabel}</label>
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
          <label className="label" htmlFor="pin">{t.auth.regPinLabel}</label>
          <div className="relative">
            <input
              id="pin"
              name="pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              required
              autoComplete="new-password"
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
          <p className="mt-1 text-xs text-slate-500">{t.auth.regPinHint}</p>
        </div>
        <div>
          <label className="label" htmlFor="confirm_pin">{t.auth.confirmPinLabel}</label>
          <input
            id="confirm_pin"
            name="confirm_pin"
            type={showPin ? "text" : "password"}
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            required
            autoComplete="new-password"
            placeholder="••••"
            className="input tracking-[0.35em]"
          />
        </div>

        <FormMessage error={state?.error} />

        <button type="submit" disabled={pending} className="btn-primary w-full">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {pending ? t.auth.regLoading : t.auth.regBtn}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        {t.auth.hasAccount}{" "}
        <Link href="/login" className="font-bold text-emerald-700 hover:underline">
          {t.auth.signInLink}
        </Link>
      </p>
    </div>
  );
}
