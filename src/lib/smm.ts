export type SmmServiceItem = {
  service: string | number;
  name: string;
  type?: string;
  category?: string;
  rate: string;
  min: string | number;
  max: string | number;
  refill?: boolean;
};

export type SmmStatusEntry = {
  status?: string;
  charge?: string;
  start_count?: string;
  remains?: string;
  currency?: string;
  error?: string;
};

function getSmmConfig() {
  const url = process.env.SMM_PROVIDER_API_URL?.trim();
  const key = process.env.SMM_PROVIDER_API_KEY?.trim();
  return { url, key };
}

export function isSmmConfigured() {
  const { url, key } = getSmmConfig();
  return Boolean(url && key);
}

async function smmPost<T>(
  payload: Record<string, unknown>,
  opts?: { noStore?: boolean; timeoutMs?: number },
): Promise<T> {
  const { url, key } = getSmmConfig();
  if (!url || !key) {
    throw new Error("SMM Provider API haijasanidiwa.");
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, ...payload }),
    ...(opts?.noStore === false ? {} : { cache: "no-store" as const }),
    signal: AbortSignal.timeout(opts?.timeoutMs ?? 6000),
  });
  if (!res.ok) {
    throw new Error(`SMM Provider imeshindwa kujibu (${res.status}).`);
  }
  return (await res.json()) as T;
}

export async function getSmmBalance() {
  return smmPost<{ balance?: string; currency?: string; error?: string }>(
    { action: "balance" },
    { timeoutMs: 3000 },
  );
}

export async function listSmmServices(opts?: { noStore?: boolean }) {
  return smmPost<SmmServiceItem[]>(
    { action: "services" },
    { noStore: opts?.noStore ?? true, timeoutMs: 8000 },
  );
}

export async function addSmmOrder(input: {
  service: string;
  link: string;
  quantity: number;
}) {
  return smmPost<{ order?: string | number; error?: string }>({
    action: "add",
    service: input.service,
    link: input.link,
    quantity: input.quantity,
  });
}

export async function getSmmOrderStatuses(orderIds: string[]) {
  if (orderIds.length === 0) return {};
  return smmPost<Record<string, SmmStatusEntry>>({
    action: "status",
    orders: orderIds.join(","),
  });
}

export function mapSmmStatus(
  raw?: string,
): "pending" | "in_progress" | "completed" | "partial" | "cancelled" | null {
  const s = (raw ?? "").trim().toLowerCase();
  if (!s) return null;
  if (s === "completed") return "completed";
  if (s === "partial") return "partial";
  if (s === "canceled" || s === "cancelled" || s === "refunded") return "cancelled";
  if (s === "in progress" || s === "processing") return "in_progress";
  if (s === "pending") return "pending";
  return null;
}
