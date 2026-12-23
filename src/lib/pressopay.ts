import { createHmac, randomUUID } from "node:crypto";

const DEFAULT_BASE_URL = "https://pressopay.com";

export type PresssoStatus = "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";

export type PresssoCheckoutResponse = {
  reference: string;
  merchantReference: string;
  status: PresssoStatus;
  checkoutUrl?: string;
};

export type PresssoPaymentStatusResponse = {
  reference?: string;
  merchantReference?: string;
  status: PresssoStatus;
  amountMinor?: number;
};

function getConfig() {
  const baseUrl = (process.env.PAYMENT_GATEWAY_API_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const key = process.env.PAYMENT_GATEWAY_API_KEY?.trim();
  const secret = process.env.PAYMENT_GATEWAY_API_SECRET?.trim();
  return { baseUrl, key, secret };
}

export function isPresssoConfigured() {
  const { key, secret } = getConfig();
  return Boolean(key && secret);
}

async function presssoFetch<T>(
  method: "GET" | "POST",
  path: string,
  payload?: unknown,
  idempotencyKey?: string,
): Promise<T> {
  const { baseUrl, key, secret } = getConfig();
  if (!key || !secret) {
    throw new Error("Usanidi wa malipo haujakamilika kwenye server.");
  }

  const stableIdempotency = method === "POST" ? (idempotencyKey || randomUUID()) : undefined;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const timestamp = new Date().toISOString();
    const nonce = randomUUID();
    const rawBody = method === "GET" ? "" : JSON.stringify(payload ?? {});
    const canonical = [timestamp, nonce, method, path, rawBody].join("\n");
    const signature = createHmac("sha256", secret).update(canonical).digest("hex");

    const headers: Record<string, string> = {
      "X-Pressso-Key": key,
      "X-Pressso-Timestamp": timestamp,
      "X-Pressso-Nonce": nonce,
      "X-Pressso-Signature": signature,
    };

    if (method === "POST" && stableIdempotency) {
      headers["Content-Type"] = "application/json";
      headers["Idempotency-Key"] = stableIdempotency;
    }

    try {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: method === "GET" ? undefined : rawBody,
        cache: "no-store",
      });

      const text = await res.text();
      let json: Record<string, unknown> = {};
      try {
        json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        // Non-JSON response
      }

      if (res.ok) {
        return json as T;
      }

      const msg =
        (typeof json.message === "string" && json.message) ||
        (typeof json.error === "string" && json.error) ||
        `Mfumo wa malipo umekataa ombi (${res.status}).`;

      // Retry once on transient 5xx/429 keeping the exact same Idempotency-Key
      if (attempt < maxAttempts && (res.status >= 500 || res.status === 429)) {
        console.warn("[PAYMENT] PressoPay transient error, retrying with same Idempotency-Key:", {
          path,
          status: res.status,
          attempt,
        });
        continue;
      }

      throw new Error(msg);
    } catch (err) {
      if (attempt < maxAttempts && !(err instanceof Error && err.message.includes("umekataa ombi"))) {
        console.warn("[PAYMENT] PressoPay network retry:", { path, attempt });
        continue;
      }
      throw err;
    }
  }

  throw new Error("Mfumo wa malipo haujajibu.");
}

export async function createPresssoCheckout(input: {
  merchantReference: string;
  amountMinor: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  description: string;
  callbackUrl?: string;
  idempotencyKey?: string;
}) {
  const { idempotencyKey, ...payload } = input;
  return presssoFetch<PresssoCheckoutResponse>(
    "POST",
    "/api/v1/checkouts",
    payload,
    idempotencyKey || input.merchantReference,
  );
}

export async function getPresssoPaymentStatus(reference: string) {
  const path = `/api/v1/payments/${encodeURIComponent(reference)}`;
  return presssoFetch<PresssoPaymentStatusResponse>("GET", path);
}
