import { NextResponse, type NextRequest } from "next/server";
import { AI_TOOL_DECLARATIONS, executeAiTool } from "@/lib/ai-tools";
import {
  buildLocalFallbackReply,
  tryLocalAiResponse,
  type ChatMessage,
} from "@/lib/local-ai";
import { getRequestIp, isThrottled, recordThrottleHit } from "@/lib/rate-limit";

const MODEL_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const SYSTEM_INSTRUCTION = `Wewe ni "Kuzafasta AI", msaidizi wa tovuti ya Kuzafasta (SMM Panel ya Tanzania).
USIWATAJIE watumiaji jina "Gemini" au "Google" wala majina ya mifumo ya ndani ya malipo ("Pressso Pay", "HarakaPay"). Jibu kwa Kiswahili rahisi na kifupi (au Kiingereza mteja akitumia Kiingereza).
Kurasa: /, /register, /login, /dashboard, /dashboard/new-order, /dashboard/add-funds (USSD Push ya M-Pesa, Airtel Money, Mixx by Yas, HaloPesa), /dashboard/orders.
Oda za 10,000+ zina punguzo hadi 20%. Hatuombi password. Tumia tools (list_services, get_my_account, check_and_credit_deposit, place_order_for_user) pale inapohitajika tu.`;

type GeminiPart =
  | { text: string }
  | { functionCall: { name: string; args?: Record<string, unknown> } }
  | { functionResponse: { name: string; response: Record<string, unknown> } };

type GeminiContent = {
  role: "user" | "model" | "function";
  parts: GeminiPart[];
};

export async function POST(request: NextRequest) {
  const ip = await getRequestIp();
  const aiKey = `ai_chat:ip:${ip}`;
  const throttle = await isThrottled(aiKey);
  if (throttle.blocked) {
    return NextResponse.json(
      { error: `Umetuma maombi mengi kwa haraka. Subiri dakika ${throttle.waitMins} kisha jaribu tena.` },
      { status: 429 },
    );
  }

  let body: { messages?: ChatMessage[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ombi si sahihi." }, { status: 400 });
  }

  const raw = Array.isArray(body.messages) ? body.messages : [];
  const history = raw
    .filter((m) => m && typeof m.text === "string" && m.text.trim())
    .slice(-12);

  if (history.length === 0) {
    return NextResponse.json({ error: "Andika ujumbe kwanza." }, { status: 400 });
  }

  const lockUntil = await recordThrottleHit(aiKey, 20, 2 * 60_000, 60_000);
  if (lockUntil > Date.now()) {
    return NextResponse.json(
      { error: "Umetuma maombi mengi kwa haraka. Subiri dakika 2 kisha jaribu tena." },
      { status: 429 },
    );
  }

  const lastUserText = history[history.length - 1]?.text ?? "";

  // 1. UPANDE WA KWANZA: AI wa ndani wa mfumo (0 credit cost, hufanya kazi muda wote)
  try {
    const localReply = await tryLocalAiResponse(history);
    if (localReply) {
      return NextResponse.json({ reply: localReply, engine: "local" });
    }
  } catch (err) {
    console.error("Local AI error:", err);
  }

  // 2. UPANDE WA PILI: Msaada wa ziada wa Gemini kwa maswali magumu/mapana (credit ndogo pekee)
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      reply: await buildLocalFallbackReply(lastUserText),
      engine: "fallback",
    });
  }

  const contents: GeminiContent[] = history.slice(-6).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.text.slice(0, 1200) }],
  }));

  try {
    for (let step = 0; step < 4; step++) {
      const res = await fetch(MODEL_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents,
          tools: [{ functionDeclarations: AI_TOOL_DECLARATIONS }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 500 },
        }),
        cache: "no-store",
      });

      const data = (await res.json()) as {
        error?: { message?: string };
        candidates?: { content?: { parts?: GeminiPart[] } }[];
      };

      if (!res.ok) {
        console.error("External AI fallback triggered:", data.error?.message ?? res.statusText);
        return NextResponse.json({
          reply: await buildLocalFallbackReply(lastUserText),
          engine: "fallback",
        });
      }

      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const calls = parts.filter(
        (p): p is { functionCall: { name: string; args?: Record<string, unknown> } } =>
          "functionCall" in p,
      );

      if (calls.length === 0) {
        const text = parts
          .filter((p): p is { text: string } => "text" in p)
          .map((p) => p.text)
          .join("\n")
          .trim();

        return NextResponse.json({
          reply: text || (await buildLocalFallbackReply(lastUserText)),
          engine: "gemini",
        });
      }

      contents.push({ role: "model", parts });

      const responseParts: GeminiPart[] = [];
      for (const call of calls) {
        const result = await executeAiTool(call.functionCall.name, call.functionCall.args ?? {});
        responseParts.push({
          functionResponse: {
            name: call.functionCall.name,
            response: result,
          },
        });
      }

      contents.push({ role: "function", parts: responseParts });
    }

    return NextResponse.json({
      reply: await buildLocalFallbackReply(lastUserText),
      engine: "fallback",
    });
  } catch (err) {
    console.error("External AI error, using local fallback:", err);
    return NextResponse.json({
      reply: await buildLocalFallbackReply(lastUserText),
      engine: "fallback",
    });
  }
}
