import { NextResponse, type NextRequest } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { GEMINI_MODEL_URL } from "@/lib/ai-knowledge";

type MediaInput = {
  mimeType: string;
  data: string;
};

function cleanMedia(raw: unknown, allowedPrefixes: string[]): MediaInput | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const mimeType =
    typeof obj.mimeType === "string"
      ? obj.mimeType.split(";")[0].trim().toLowerCase()
      : "";
  const data = typeof obj.data === "string" ? obj.data.trim() : "";
  if (!mimeType || !data || data.length > 4_500_000) return null;
  if (!allowedPrefixes.some((p) => mimeType.startsWith(p))) return null;
  if (!/^[A-Za-z0-9+/=]+$/.test(data)) return null;
  return { mimeType: mimeType === "audio/mp3" ? "audio/mpeg" : mimeType, data };
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY haijawekwa kwenye server." },
      { status: 503 },
    );
  }

  let body: { audio?: unknown; image?: unknown; draftQuestion?: unknown; existingAnswer?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const audio = cleanMedia(body.audio, ["audio/"]);
  const image = cleanMedia(body.image, ["image/"]);
  const draftQuestion =
    typeof body.draftQuestion === "string" ? body.draftQuestion.trim().slice(0, 800) : "";
  const existingAnswer =
    typeof body.existingAnswer === "string" ? body.existingAnswer.trim().slice(0, 800) : "";

  if (!audio && !image && !draftQuestion) {
    return NextResponse.json(
      { error: "Weka voice note, picha au swali la mteja kwanza." },
      { status: 400 },
    );
  }

  const parts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[] = [];
  if (audio) parts.push({ inlineData: { mimeType: audio.mimeType, data: audio.data } });
  if (image) parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });

  const instruction = `Wewe unamsaidia Admin wa Kuzafasta (SMM Panel ya Tanzania) kufundisha Kuzafasta AI.
Chakata voice note ya Admin (kama ipo), picha ya mafunzo (kama ipo), na swali la mteja (kama lipo).
Rudisha JSON pekee yenye funguo hizi:
- "topic": kichwa kifupi cha mada (Kiswahili, maneno 3-7)
- "keywords": orodha ya maneno muhimu 5-8 ya Kiswahili na Kiingereza (mfano ["malipo", "salio halijaingia", "pending payment"])
- "answer": jibu rasmi, safi na kamili ambalo AI atawapa wateja kwa usawa
- "transcript": nakala fupi ya maneno yaliyosikika kwenye voice note au maelezo mafupi ya picha (ikiwa vipo).
${draftQuestion ? `Swali la mteja: "${draftQuestion}"` : ""}
${existingAnswer ? `Rasimu ya jibu la awali: "${existingAnswer}"` : ""}`;

  parts.push({ text: instruction });

  try {
    const res = await fetch(GEMINI_MODEL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 700,
          responseMimeType: "application/json",
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    const json = (await res.json()) as {
      error?: { message?: string };
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };

    if (!res.ok) {
      return NextResponse.json(
        { error: json.error?.message ?? "Imeshindikana kutafsiri mafunzo na AI." },
        { status: 502 },
      );
    }

    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
    const cleanedJson = rawText.replace(/^```json\s*|\s*```$/g, "").trim();
    const parsed = JSON.parse(cleanedJson) as {
      topic?: string;
      keywords?: string[];
      answer?: string;
      transcript?: string;
    };

    return NextResponse.json({
      topic: String(parsed.topic ?? "").trim(),
      keywords: Array.isArray(parsed.keywords)
        ? parsed.keywords.map((k) => String(k).trim()).filter(Boolean)
        : [],
      answer: String(parsed.answer ?? "").trim(),
      transcript: String(parsed.transcript ?? "").trim(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Imeshindikana kuchakata mafunzo." },
      { status: 500 },
    );
  }
}
