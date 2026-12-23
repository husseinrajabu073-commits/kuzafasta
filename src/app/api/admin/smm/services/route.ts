import { NextResponse, type NextRequest } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { isSmmConfigured, listSmmServices, type SmmServiceItem } from "@/lib/smm";

let cached: { at: number; items: SmmServiceItem[] } | null = null;
const CACHE_MS = 5 * 60 * 1000;
const USD_TO_TZS = 2650;

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isSmmConfigured()) {
    return NextResponse.json({ error: "SMM Provider haijasanidiwa." }, { status: 503 });
  }

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  if (q.length < 2) {
    return NextResponse.json({ items: [] });
  }

  try {
    if (!cached || Date.now() - cached.at > CACHE_MS) {
      const items = await listSmmServices();
      cached = { at: Date.now(), items: Array.isArray(items) ? items : [] };
    }

    const words = q.split(/\s+/).filter(Boolean);
    const matches = cached.items
      .filter((s) => {
        const hay = `${s.service} ${s.name} ${s.category ?? ""}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .slice(0, 30)
      .map((s) => ({
        id: String(s.service),
        name: s.name,
        category: s.category ?? "",
        usdRate: Number(s.rate),
        tzsCost: Math.round(Number(s.rate) * USD_TO_TZS),
        min: Number(s.min),
        max: Number(s.max),
      }));

    return NextResponse.json({ items: matches });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Imeshindikana kusoma huduma za JAP." },
      { status: 502 },
    );
  }
}
