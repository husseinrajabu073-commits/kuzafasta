"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Loader2,
  CheckCircle2,
  Zap,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { cn, formatTZS } from "@/lib/format";
import { FormMessage } from "@/components/form-message";
import { useLanguage } from "@/components/language-provider";

const QUICK = [5000, 10000, 20000, 50000, 100000];

const PRIMARY_GATEWAY = {
  id: "pressopay" as const,
  name: "Malipo ya Moja kwa Moja",
  badge: "Papo Hapo • USSD Push",
  subtitle:
    "Inafanya kazi na M-Pesa, Mixx by Yas, Airtel Money na HaloPesa. Utapokea ujumbe wa kuweka PIN moja kwa moja kwenye simu yako.",
  createUrl: "/api/payments/pressopay/create",
  statusUrl: "/api/payments/pressopay/status",
};

type ActiveCheckout = {
  reference: string;
  status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";
  checkoutUrl: string | null;
  statusUrl?: string;
  amount: number;
  phone: string;
};

export function DepositForm({
  initialCheckout = null,
  defaultPhone = "",
}: {
  initialCheckout?: ActiveCheckout | null;
  defaultPhone?: string;
}) {
  return (
    <UssdGatewayForm
      gateway={PRIMARY_GATEWAY}
      initialCheckout={initialCheckout}
      defaultPhone={defaultPhone}
    />
  );
}

function UssdGatewayForm({
  gateway,
  initialCheckout = null,
  defaultPhone = "",
}: {
  gateway: typeof PRIMARY_GATEWAY;
  initialCheckout?: ActiveCheckout | null;
  defaultPhone?: string;
}) {
  const router = useRouter();
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const [amount, setAmount] = useState<number>(initialCheckout?.amount ?? 10000);
  const [phone, setPhone] = useState(initialCheckout?.phone || defaultPhone);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [retryingPush, setRetryingPush] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [checkout, setCheckout] = useState<ActiveCheckout | null>(initialCheckout);

  const pollStatus = useCallback(
    async (reference: string, customStatusUrl?: string) => {
      setChecking(true);
      try {
        const targetUrl = customStatusUrl || gateway.statusUrl;
        const res = await fetch(
          `${targetUrl}?reference=${encodeURIComponent(reference)}`,
        );
        const json = (await res.json()) as {
          status?: ActiveCheckout["status"];
          error?: string;
        };
        if (json.error) setError(json.error);
        if (json.status) {
          setCheckout((prev) => (prev ? { ...prev, status: json.status! } : prev));
          if (json.status === "COMPLETED") {
            router.refresh();
          }
        }
      } catch {
        // Ignore transient network errors during background poll
      } finally {
        setChecking(false);
      }
    },
    [gateway.statusUrl, router],
  );

  useEffect(() => {
    if (!checkout || checkout.status !== "PENDING") return;
    const initial = setTimeout(() => {
      void pollStatus(checkout.reference, checkout.statusUrl);
    }, 500);
    const id = setInterval(() => {
      void pollStatus(checkout.reference, checkout.statusUrl);
    }, 4000);
    return () => {
      clearTimeout(initial);
      clearInterval(id);
    };
  }, [checkout, pollStatus]);

  async function startCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!amount || amount < 1000) {
      return setError("Kiasi cha chini ni TZS 1,000.");
    }
    setSubmitting(true);
    try {
      const res = await fetch(gateway.createUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, phone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Imeshindikana kuanzisha malipo.");
      } else {
        setCheckout(json as ActiveCheckout);
      }
    } catch {
      setError("Tatizo la mtandao. Jaribu tena.");
    } finally {
      setSubmitting(false);
    }
  }

  async function retryAlternativePush() {
    if (!checkout) return;
    setError(undefined);
    setRetryingPush(true);
    try {
      await fetch("/api/payments/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: checkout.reference }),
      }).catch(() => null);

      const res = await fetch("/api/payments/harakapay/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: checkout.amount, phone: checkout.phone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Imeshindikana kutuma tena push.");
      } else {
        setCheckout(json as ActiveCheckout);
        router.refresh();
      }
    } catch {
      setError("Tatizo la mtandao. Jaribu tena.");
    } finally {
      setRetryingPush(false);
    }
  }

  async function cancelAndReset() {
    const refToCancel = checkout?.status === "PENDING" ? checkout.reference : null;
    setCheckout(null);
    setError(undefined);
    if (refToCancel) {
      await fetch("/api/payments/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: refToCancel }),
      }).catch(() => null);
      router.refresh();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="card space-y-5 lg:col-span-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            <Zap className="h-3.5 w-3.5" /> {isEn ? "Instant • USSD Push" : gateway.badge}
          </span>
          <h2 className="mt-3 text-lg font-bold text-slate-950">
            {isEn ? "Pay with Mobile Money" : `Lipa kwa Simu Yako (${gateway.name})`}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isEn
              ? "Works with M-Pesa, Mixx by Yas, Airtel Money & HaloPesa. You will receive a PIN prompt directly on your phone."
              : gateway.subtitle}
          </p>
        </div>

        {!checkout ? (
          <form onSubmit={startCheckout} className="space-y-4">
            <div>
              <label className="label" htmlFor="gw-amount">{isEn ? "1. Amount (TZS)" : "1. Kiasi (TZS)"}</label>
              <input
                id="gw-amount"
                type="number"
                min={1000}
                step={100}
                required
                value={amount || ""}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="input"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {QUICK.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setAmount(q)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                      amount === q
                        ? "bg-slate-950 text-emerald-400"
                        : "neu-sm text-slate-700 hover:text-emerald-700",
                    )}
                  >
                    {q.toLocaleString("en-US")}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label" htmlFor="gw-phone">{isEn ? "2. Mobile Money Phone Number" : "2. Namba ya Simu ya Kulipia"}</label>
              <input
                id="gw-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0712345678"
                className="input"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                {isEn
                  ? `Make sure this phone is nearby with at least ${formatTZS(amount)}.`
                  : `Hakikisha simu hii iko karibu na ina salio la ${formatTZS(amount)}.`}
              </p>
            </div>

            <FormMessage error={error} />

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              {submitting
                ? isEn
                  ? "Sending prompt to phone..."
                  : "Inatuma ombi kwenye simu..."
                : isEn
                  ? `Pay Now (${formatTZS(amount)})`
                  : `Lipa Sasa (${formatTZS(amount)})`}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {checkout.status === "PENDING" && (
              <div className="neu-inset border border-emerald-500/30 p-5">
                <div className="flex items-center gap-3 font-bold text-slate-950">
                  <Loader2 className="h-5 w-5 animate-spin shrink-0 text-emerald-600" />
                  <span>Angalia simu yako ({checkout.phone})</span>
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  Tumetuma ombi la malipo ya <b>{formatTZS(checkout.amount)}</b> kwenye simu yako. Weka PIN yako ya Mobile Money kukamilisha. Salio litaongezeka kiotomatiki punde tu ukithibitisha.
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  Kama ujumbe wa PIN haujatokea ndani ya sekunde 10, bonyeza <b>Tuma Tena Push</b>{" "}
                  {checkout.checkoutUrl ? <>au <b>Fungua Link ya Malipo</b></> : ""} hapa chini.
                </p>
                <div className="mt-3 text-xs text-slate-500">
                  Reference: <code className="font-bold text-emerald-700">{checkout.reference}</code>
                </div>
              </div>
            )}

            {checkout.status === "COMPLETED" && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-900">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" /> Malipo Yamekamilika!
                </div>
                <p className="mt-2 text-sm">
                  {formatTZS(checkout.amount)} imeongezwa kwenye wallet yako. Sasa unaweza kuweka oda.
                </p>
              </div>
            )}

            {(checkout.status === "FAILED" || checkout.status === "CANCELLED") && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-5 text-rose-900">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-5 w-5 text-rose-600" /> Malipo Hayakukamilika
                </div>
                <p className="mt-2 text-sm">
                  Ombi limekataliwa au limeghairiwa ({checkout.status}). Hakuna pesa iliyokatwa.
                </p>
              </div>
            )}

            <FormMessage error={error} />

            <div className="flex flex-wrap gap-2">
              {checkout.status === "PENDING" && (
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => void pollStatus(checkout.reference, checkout.statusUrl)}
                  className="btn-primary"
                >
                  {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  Angalia Hali ya Malipo
                </button>
              )}
              {checkout.status === "PENDING" && checkout.statusUrl !== "/api/payments/harakapay/status" && (
                <button
                  type="button"
                  disabled={retryingPush}
                  onClick={() => void retryAlternativePush()}
                  className="btn-ghost"
                >
                  {retryingPush ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4 text-emerald-600" />}
                  Tuma Tena Push
                </button>
              )}
              {checkout.status === "PENDING" && checkout.checkoutUrl && (
                <a
                  href={checkout.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost"
                >
                  <ExternalLink className="h-4 w-4" /> Fungua Link ya Malipo
                </a>
              )}
              <button
                type="button"
                onClick={() => void cancelAndReset()}
                className="btn-ghost"
              >
                Anza Muamala Mwingine
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-2">
        <div className="card sticky top-20 space-y-4">
          <h3 className="font-bold text-slate-950">{isEn ? "How It Works" : "Inavyofanya Kazi"}</h3>
          {isEn ? (
            <ol className="space-y-3 text-sm text-slate-600">
              <Step n={1}>Choose the deposit amount (minimum TZS 1,000).</Step>
              <Step n={2}>Enter your mobile money number (M-Pesa, Mixx by Yas, Airtel or HaloPesa).</Step>
              <Step n={3}>Click <b className="text-slate-950">Pay Now</b> and confirm with your PIN on your phone.</Step>
              <Step n={4}>Your wallet balance is credited automatically.</Step>
            </ol>
          ) : (
            <ol className="space-y-3 text-sm text-slate-600">
              <Step n={1}>Chagua kiasi unachotaka kuweka (kuanzia TZS 1,000).</Step>
              <Step n={2}>Weka namba yako ya simu (M-Pesa, Mixx by Yas, Airtel au HaloPesa).</Step>
              <Step n={3}>Bonyeza <b className="text-slate-950">Lipa Sasa</b> na uthibitishe kwa PIN kwenye simu yako.</Step>
              <Step n={4}>Salio linaongezwa papo hapo kwenye wallet yako.</Step>
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-bold text-white">{n}</span>
      <div>{children}</div>
    </li>
  );
}
