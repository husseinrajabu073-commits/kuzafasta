const DEFAULT_BASE_URL = "https://harakapay.net";

export type HarakaCollectResponse = {
  success: boolean;
  message?: string;
  order_id?: string;
  amount?: number;
  net_amount?: number;
  fee?: number;
  error?: string;
};

export type HarakaStatusResponse = {
  success: boolean;
  payment?: {
    order_id: string;
    status: string; // "completed" | "failed" | "pending"
    amount: number;
    net_amount?: number;
    fee_amount?: number;
  };
  error?: string;
  message?: string;
};

function getConfig() {
  const baseUrl = (process.env.HARAKAPAY_API_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const apiKey = process.env.HARAKAPAY_API_KEY?.trim();
  return { baseUrl, apiKey };
}

export function isHarakaConfigured() {
  return Boolean(getConfig().apiKey);
}

async function harakaFetch<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const { baseUrl, apiKey } = getConfig();
  if (!apiKey) {
    throw new Error("Usanidi wa malipo haujakamilika kwenye server.");
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "X-API-Key": apiKey,
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
    },
    body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
    cache: "no-store",
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    // Non-JSON response
  }

  if (!res.ok || json.success === false) {
    const msg =
      (typeof json.message === "string" && json.message) ||
      (typeof json.error === "string" && json.error) ||
      `Mfumo wa malipo umekataa ombi (${res.status}).`;
    throw new Error(msg);
  }

  return json as T;
}

export async function collectHarakaPayment(input: {
  phone: string;
  amount: number;
  description?: string;
  webhook_url?: string;
}) {
  return harakaFetch<HarakaCollectResponse>("POST", "/api/v1/collect", input);
}

export async function getHarakaPaymentStatus(orderId: string) {
  return harakaFetch<HarakaStatusResponse>(
    "GET",
    `/api/v1/status/${encodeURIComponent(orderId)}`,
  );
}

export function normalizeHarakaStatus(status?: string): "PENDING" | "COMPLETED" | "FAILED" {
  const s = (status ?? "").toLowerCase();
  if (s === "completed" || s === "success" || s === "paid") return "COMPLETED";
  if (s === "failed" || s === "cancelled" || s === "canceled") return "FAILED";
  return "PENDING";
}
