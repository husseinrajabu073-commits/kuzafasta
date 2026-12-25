import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { authenticateApiKey } from "@/lib/api-keys";
import { PLATFORMS } from "@/lib/constants";
import { isValidHttpUrl, placeOrderForUserId } from "@/lib/orders";
import {
  evaluateResellerPricing,
  getCachedSmmServicesMap,
  getPricingConfig,
  syncServicePricesWithJap,
} from "@/lib/pricing-guard";
import { getRequestIp, isThrottled, recordThrottleHit } from "@/lib/rate-limit";
import { syncOpenOrders } from "@/lib/smm-sync";

const PLATFORM_NAMES = new Map<string, string>(PLATFORMS.map((p) => [p.id, p.name]));

const STATUS_OUT: Record<string, string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  partial: "Partial",
  cancelled: "Canceled",
};

async function readRequestParams(request: NextRequest): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((v, k) => {
    out[k.toLowerCase()] = v;
  });

  if (request.method === "GET") return out;

  const ct = (request.headers.get("content-type") ?? "").toLowerCase();
  try {
    if (ct.includes("application/json")) {
      const json = (await request.json()) as Record<string, unknown>;
      if (json && typeof json === "object") {
        for (const [k, v] of Object.entries(json)) {
          if (v !== undefined && v !== null) out[k.toLowerCase()] = String(v);
        }
      }
      return out;
    }

    const rawText = await request.text();
    if (!rawText.trim()) return out;

    if (ct.includes("application/x-www-form-urlencoded")) {
      new URLSearchParams(rawText).forEach((v, k) => {
        out[k.toLowerCase()] = v;
      });
      return out;
    }

    // Fallback: jaribu JSON kisha URLSearchParams kwa mifumo isiyoweka content-type
    try {
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed)) {
          if (v !== undefined && v !== null) out[k.toLowerCase()] = String(v);
        }
        return out;
      }
    } catch {
      new URLSearchParams(rawText).forEach((v, k) => {
        out[k.toLowerCase()] = v;
      });
    }
  } catch {
    // Ignore malformed body
  }

  return out;
}

async function handleApiV2(request: NextRequest) {
  const ip = await getRequestIp();
  const badKeyKey = `api_v2:bad:${ip}`;
  const floodKey = `api_v2:ip:${ip}`;

  const [badCheck, floodCheck] = await Promise.all([
    isThrottled(badKeyKey),
    isThrottled(floodKey),
  ]);
  if (badCheck.blocked || floodCheck.blocked) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again shortly." },
      { status: 429 },
    );
  }

  const params = await readRequestParams(request);
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  const apiKey = (params.key || bearer || "").trim();

  if (!apiKey) {
    await recordThrottleHit(badKeyKey, 20, 5 * 60_000, 5 * 60_000);
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  const auth = await authenticateApiKey(apiKey);
  if (!auth) {
    await recordThrottleHit(badKeyKey, 20, 5 * 60_000, 5 * 60_000);
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  const floodLock = await recordThrottleHit(floodKey, 120, 60_000, 60_000);
  if (floodLock > Date.now()) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
  }

  const action = (params.action ?? "").trim().toLowerCase();

  // 1. BALANCE
  if (action === "balance") {
    const { data: profile, error } = await admin
      .from("profiles")
      .select("balance")
      .eq("id", auth.userId)
      .single();

    if (error || !profile) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    return NextResponse.json({
      balance: Number(profile.balance).toFixed(2),
      currency: "TZS",
    });
  }

  // 2. SERVICES (bei zina punguzo maalum la wauzaji + zinasawazishwa na provider kulinda faida)
  if (action === "services") {
    await syncServicePricesWithJap().catch(() => null);
    const [{ data: services, error }, config, japMap] = await Promise.all([
      admin
        .from("services")
        .select("id, platform, name, rate_per_1000, min_quantity, max_quantity, provider_service_id")
        .eq("is_active", true)
        .order("platform")
        .order("id"),
      getPricingConfig(),
      getCachedSmmServicesMap(),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      (services ?? []).map((s) => {
        const evalRes = evaluateResellerPricing(
          {
            rate_per_1000: Number(s.rate_per_1000),
            provider_service_id: s.provider_service_id,
          },
          japMap,
          config,
        );
        return {
          service: Number(s.id),
          name: s.name,
          type: "Default",
          category: PLATFORM_NAMES.get(s.platform) ?? s.platform,
          rate: evalRes.resellerRateTzs.toFixed(2),
          min: Number(s.min_quantity),
          max: Number(s.max_quantity),
          refill: false,
          cancel: false,
        };
      }),
    );
  }

  // 3. ADD ORDER
  if (action === "add") {
    const serviceId = Number(params.service);
    const link = (params.link ?? "").trim();
    const quantity = Math.round(Number(params.quantity ?? 0));

    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      return NextResponse.json({ error: "Incorrect service ID" }, { status: 400 });
    }
    if (!isValidHttpUrl(link)) {
      return NextResponse.json({ error: "Invalid link" }, { status: 400 });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return NextResponse.json({ error: "Invalid quantity" }, { status: 400 });
    }

    const res = await placeOrderForUserId(auth.userId, {
      serviceId,
      link,
      quantity,
      isReseller: true,
    });
    if (res.error || !res.order) {
      const msg = res.error ?? "Failed to place order";
      const normalized = msg.toLowerCase().includes("salio halitoshi")
        ? "Not enough funds on balance"
        : msg;
      return NextResponse.json({ error: normalized }, { status: 400 });
    }

    return NextResponse.json({ order: Number(res.order.id) });
  }

  // 4. STATUS (single order or comma-separated orders)
  if (action === "status") {
    await syncOpenOrders({ userId: auth.userId, maxAgeMs: 10_000 }).catch(() => null);

    if (params.orders) {
      const ids = params.orders
        .split(",")
        .map((x) => Number(x.trim()))
        .filter((n) => Number.isInteger(n) && n > 0)
        .slice(0, 100);

      if (ids.length === 0) {
        return NextResponse.json({ error: "Incorrect order ID" }, { status: 400 });
      }

      const { data: rows } = await admin
        .from("orders")
        .select("id, cost, status, remains")
        .eq("user_id", auth.userId)
        .in("id", ids);

      const map = new Map((rows ?? []).map((r) => [Number(r.id), r]));
      const result: Record<string, unknown> = {};
      for (const id of ids) {
        const row = map.get(id);
        if (!row) {
          result[String(id)] = { error: "Incorrect order ID" };
        } else {
          result[String(id)] = {
            charge: Number(row.cost).toFixed(2),
            start_count: "0",
            status: STATUS_OUT[row.status] ?? "Pending",
            remains: String(row.remains ?? 0),
            currency: "TZS",
          };
        }
      }
      return NextResponse.json(result);
    }

    const orderId = Number(params.order);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ error: "Incorrect order ID" }, { status: 400 });
    }

    const { data: row } = await admin
      .from("orders")
      .select("id, cost, status, remains")
      .eq("user_id", auth.userId)
      .eq("id", orderId)
      .maybeSingle();

    if (!row) {
      return NextResponse.json({ error: "Incorrect order ID" }, { status: 404 });
    }

    return NextResponse.json({
      charge: Number(row.cost).toFixed(2),
      start_count: "0",
      status: STATUS_OUT[row.status] ?? "Pending",
      remains: String(row.remains ?? 0),
      currency: "TZS",
    });
  }

  return NextResponse.json({ error: "Incorrect action" }, { status: 400 });
}

export async function POST(request: NextRequest) {
  return handleApiV2(request);
}

export async function GET(request: NextRequest) {
  return handleApiV2(request);
}
