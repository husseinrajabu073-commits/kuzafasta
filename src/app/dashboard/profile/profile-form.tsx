"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, Save, Trash2 } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { ImageUploader } from "@/components/image-uploader";
import { useLanguage } from "@/components/language-provider";
import { changePinAction, deleteAccountAction, updateProfileAction } from "./actions";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile, hasPin }: { profile: Profile; hasPin: boolean }) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [profileState, profileAction, profilePending] = useActionState(updateProfileAction, null);
  const [pinState, pinAction, pinPending] = useActionState(changePinAction, null);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteAccountAction, null);
  const [showPin, setShowPin] = useState(false);

  return (
    <div className="max-w-2xl space-y-6">
      {/* 1. Picha, Username & Namba ya Simu */}
      <form action={profileAction} className="card space-y-5">
        <input type="hidden" name="avatar_url" value={avatarUrl} />

        <div>
          <label className="label">{isEn ? "Profile Photo" : "Picha ya Wasifu"}</label>
          <ImageUploader
            label={isEn ? "Upload New Photo" : "Pakia Picha Mpya"}
            initialUrl={avatarUrl}
            onUploaded={(url) => setAvatarUrl(url)}
          />
        </div>

        <div>
          <label className="label" htmlFor="full_name">Username</label>
          <input
            id="full_name"
            name="full_name"
            required
            minLength={2}
            defaultValue={profile.full_name ?? ""}
            className="input"
          />
        </div>

        <div>
          <label className="label" htmlFor="phone">{isEn ? "Phone Number" : "Namba ya Simu"}</label>
          <input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={profile.phone ?? ""}
            placeholder="0712345678"
            className="input"
          />
        </div>

        <FormMessage error={profileState?.error} message={profileState?.message} />

        <button type="submit" disabled={profilePending} className="btn-primary">
          {profilePending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {profilePending
            ? isEn ? "Saving..." : "Inahifadhi..."
            : isEn ? "Save Profile" : "Hifadhi Wasifu"}
        </button>
      </form>

      {/* 2. Badilisha PIN */}
      <form action={pinAction} className="card space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-950 text-emerald-400">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-950">
                {hasPin
                  ? isEn ? "Change Login PIN" : "Badilisha PIN ya Kuingia"
                  : isEn ? "Set Login PIN" : "Weka PIN ya Kuingia"}
              </h2>
              <p className="text-xs text-slate-500">
                {isEn ? "Use 4 digits to protect your account." : "Tumia tarakimu 4 za namba kulinda akaunti yako."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPin((v) => !v)}
            aria-label={showPin ? (isEn ? "Hide PIN" : "Ficha PIN") : isEn ? "Show PIN" : "Onyesha PIN"}
            className="text-xs font-semibold text-slate-600 hover:text-slate-950"
          >
            {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {hasPin && (
          <div>
            <label className="label" htmlFor="current_pin">{isEn ? "Current PIN" : "PIN ya Sasa"}</label>
            <input
              id="current_pin"
              name="current_pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              required
              placeholder="••••"
              className="input tracking-[0.35em]"
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="new_pin">{isEn ? "New PIN (4 Digits)" : "PIN Mpya (Tarakimu 4)"}</label>
            <input
              id="new_pin"
              name="new_pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              required
              placeholder="••••"
              className="input tracking-[0.35em]"
            />
          </div>
          <div>
            <label className="label" htmlFor="confirm_pin">{isEn ? "Confirm New PIN" : "Thibitisha PIN Mpya"}</label>
            <input
              id="confirm_pin"
              name="confirm_pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              required
              placeholder="••••"
              className="input tracking-[0.35em]"
            />
          </div>
        </div>

        <FormMessage error={pinState?.error} message={pinState?.message} />

        <button type="submit" disabled={pinPending} className="btn-primary">
          {pinPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          {pinPending
            ? isEn ? "Updating PIN..." : "Inasasisha PIN..."
            : hasPin
              ? isEn ? "Change PIN" : "Badilisha PIN"
              : isEn ? "Set PIN" : "Weka PIN"}
        </button>
      </form>

      {/* 3. Futa Akaunti */}
      <form action={deleteAction} className="card space-y-4 border border-rose-200 bg-rose-50/40">
        <div className="flex items-start gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-600 text-white">
            <Trash2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-rose-950">{isEn ? "Delete Account" : "Futa Akaunti"}</h2>
            <p className="text-xs text-rose-800">
              {isEn
                ? "Deleting your account permanently erases your data, remaining balance, and order history."
                : "Ukifuta akaunti yako, taarifa zako zote, salio lililobaki, na historia ya oda zitafutwa kabisa na haziwezi kurudishwa."}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="confirm_word">{isEn ? "Type FUTA to confirm" : "Andika neno FUTA kuthibitisha"}</label>
            <input
              id="confirm_word"
              name="confirm_word"
              required
              autoComplete="off"
              placeholder="FUTA"
              className="input uppercase"
            />
          </div>
          {hasPin && (
            <div>
              <label className="label" htmlFor="delete_pin">{isEn ? "Enter your PIN" : "Weka PIN yako"}</label>
              <input
                id="delete_pin"
                name="pin"
                type="password"
                inputMode="numeric"
                pattern="[0-9]{4,6}"
                maxLength={6}
                required
                placeholder="••••"
                className="input tracking-[0.35em]"
              />
            </div>
          )}
        </div>

        <FormMessage error={deleteState?.error} message={deleteState?.message} />

        <button
          type="submit"
          disabled={deletePending}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
        >
          {deletePending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          {deletePending
            ? isEn ? "Deleting account..." : "Inafuta akaunti..."
            : isEn ? "Delete Account Forever" : "Futa Akaunti Kabisa"}
        </button>
      </form>
    </div>
  );
}
