"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { FormMessage } from "@/components/form-message";

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.02 21.17 7.19 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.02 14.03a7.18 7.18 0 0 1 0-4.06V6.83H1.01a12.01 12.01 0 0 0 0 10.34l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.29 0 12 0 7.19 0 3.02 2.83 1.01 6.83l4.01 3.14c.98-2.95 3.73-5.14 6.98-5.14Z"
      />
    </svg>
  );
}

function CallbackErrorMessage() {
  const params = useSearchParams();
  const code = params.get("error");
  if (!code) return null;

  const text =
    code === "google_cancelled"
      ? "Umeghairi kuingia kwa Google. Unaweza kujaribu tena au kuingia kwa PIN."
      : code === "google_failed"
        ? "Imeshindikana kukamilisha kuingia kwa Google. Jaribu tena au ingia kwa PIN."
        : undefined;

  return text ? <FormMessage error={text} /> : null;
}

export function GoogleAuthButton({ label = "Endelea na Google" }: { label?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();

  async function handleGoogleLogin() {
    setError(undefined);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (oauthErr) {
        const msg = oauthErr.message.toLowerCase();
        setError(
          msg.includes("not enabled") || msg.includes("unsupported provider")
            ? "Kuingia kwa Google bado hakujawashwa kwenye mfumo. Tumia PIN hapo chini."
            : "Imeshindikana kuunganisha na Google. Jaribu tena.",
        );
        setLoading(false);
      }
    } catch {
      setError("Tatizo la mtandao wakati wa kufungua Google. Jaribu tena.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading}
        className="flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-5 w-5 animate-spin text-slate-600" /> : <GoogleIcon />}
        <span>{loading ? "Inaelekeza Google..." : label}</span>
      </button>

      <FormMessage error={error} />
      <Suspense fallback={null}>
        <CallbackErrorMessage />
      </Suspense>
    </div>
  );
}
