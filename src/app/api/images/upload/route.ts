import { NextResponse, type NextRequest } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { isImgbbConfigured, uploadToImgbb } from "@/lib/imgbb";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase bado haijaunganishwa." }, { status: 503 });
  }
  if (!isImgbbConfigured()) {
    return NextResponse.json({ error: "Huduma ya kupakia picha haijasanidiwa bado." }, { status: 503 });
  }

  const supabase = await createClient();
  const [{ data: { user } }, adminOk] = await Promise.all([
    supabase.auth.getUser(),
    isAdminAuthenticated(),
  ]);

  if (!user && !adminOk) {
    return NextResponse.json({ error: "Hujaingia kwenye akaunti." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Tuma picha kwa multipart/form-data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Chagua faili la picha." }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Faili lazima liwe picha (PNG, JPG, WebP)." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Picha isizidi ukubwa wa 5MB." }, { status: 400 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 60);
    const result = await uploadToImgbb(base64, cleanName);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Imeshindikana kupakia picha.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
