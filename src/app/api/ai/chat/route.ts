import { after, NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import {
  buildKnowledgeContextPrompt,
  GEMINI_MODEL_URL,
  getActiveAiKnowledge,
  matchKnowledgeEntry,
  recordAiChatLog,
} from "@/lib/ai-knowledge";
import { AI_TOOL_DECLARATIONS, executeAiTool } from "@/lib/ai-tools";
import {
  buildLocalFallbackReply,
  tryLocalAiResponse,
  type ChatMessage,
} from "@/lib/local-ai";
import { getRequestIp, isThrottled, recordThrottleHit } from "@/lib/rate-limit";

const BASE_SYSTEM_INSTRUCTION = `Wewe ni "Kuzafasta AI", msaidizi wa tovuti ya Kuzafasta (SMM Panel ya Tanzania).
USIWATAJIE watumiaji jina "Gemini" au "Google" wala majina ya mifumo ya ndani ya malipo ("Pressso Pay", "HarakaPay"). Jibu kwa Kiswahili rahisi, safi na kifupi (au Kiingereza mteja akitumia Kiingereza).
Kurasa na Vipengele:
- / , /register, /login (PIN ya tarakimu 4 au Continue with Google), /dashboard
- /dashboard/new-order (Instagram Followers/Likes/Reels/Comments/Profile Visits, TikTok Followers/Likes/Views/Story Views, YouTube Subscribers/Views/Likes/Watch Time, Facebook Page Likes/Post Likes/Video Views/Story Views, X Followers/Likes/Views, Telegram Members/Views, Website Traffic Visitors). Oda za 10,000+ zina punguzo hadi 20%.
- /dashboard/add-funds (USSD Push ya M-Pesa, Airtel Money, Mixx by Yas, HaloPesa kuanzia TZS 1,000).
- /dashboard/orders (hali za oda zinasasishwa moja kwa moja).
- /dashboard/affiliate (Alika & Pata 5%: kamisheni 5% maisha yote kwa oda zilizokamilika; kuhamisha kwenda wallet kuanzia TZS 500; kutoa kwenda simu kupitia Admin kuanzia TZS 10,000).
- /dashboard/api (Reseller API /api/v2 kwa bei maalum za jumla).
- /dashboard/report (Ripoti Tatizo kwa mteja aliyeingia akiweka maelezo < 400 maneno na screenshot 1–3, majibu saa 24–48).
- Sheria (/terms): Baada ya kuweka salio kwenye wallet, hakuna huduma ya kurudisha pesa taslimu (No Refund) wala kutoa pesa (No Withdraw) — salio ni kwa huduma za mfumo pekee. Hatuombi password.
- Picha & Voice Note: Mtumiaji akituma picha (screenshot ya malipo, kosa, au akaunti) au voice note (sauti), isome/isikilize kwa makini, eleza kwa kifupi ulichokiona au kusikia, kisha tumia tools (list_services, get_my_account, check_and_credit_deposit, place_order_for_user) au mpe suluhu ya haraka.`;

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/ogg",
  "audio/wav",
  "audio/aac",
]);

const MAX_ATTACHMENT_B64_LEN = 4_500_000; // ~3.3 MB binary

type ChatAttachment = {
  kind: "image" | "audio";
  mimeType: string;
  data: string;
};

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } }
  | { functionCall: { name: string; args?: Record<string, unknown> } }
  | { functionResponse: { name: string; response: Record<string, unknown> } };

type GeminiContent = {
  role: "user" | "model" | "function";
  parts: GeminiPart[];
};

function sanitizeAttachment(raw: unknown): ChatAttachment | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const kind = obj.kind === "image" || obj.kind === "audio" ? obj.kind : null;
  const rawMime = typeof obj.mimeType === "string" ? obj.mimeType.split(";")[0].trim().toLowerCase() : "";
  const data = typeof obj.data === "string" ? obj.data.trim() : "";

  if (!kind || !rawMime || !data || data.length > MAX_ATTACHMENT_B64_LEN) return null;
  if (kind === "image" && !ALLOWED_IMAGE_MIMES.has(rawMime)) return null;
  if (kind === "audio" && !ALLOWED_AUDIO_MIMES.has(rawMime)) return null;
  if (!/^[A-Za-z0-9+/=]+$/.test(data)) return null;

  return { kind, mimeType: rawMime === "audio/mp3" ? "audio/mpeg" : rawMime, data };
}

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

  let body: { messages?: ChatMessage[]; attachment?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ombi si sahihi." }, { status: 400 });
  }

  const attachment = sanitizeAttachment(body.attachment);
  const raw = Array.isArray(body.messages) ? body.messages : [];
  const history = raw
    .filter((m) => m && typeof m.text === "string" && m.text.trim())
    .slice(-12);

  if (history.length === 0 && !attachment) {
    return NextResponse.json({ error: "Andika ujumbe, pakia picha au rekodi sauti kwanza." }, { status: 400 });
  }

  const lockUntil = await recordThrottleHit(aiKey, 20, 2 * 60_000, 60_000);
  if (lockUntil > Date.now()) {
    return NextResponse.json(
      { error: "Umetuma maombi mengi kwa haraka. Subiri dakika 2 kisha jaribu tena." },
      { status: 429 },
    );
  }

  const lastUserText = history[history.length - 1]?.text?.trim() ?? "";
  const logQuestion = attachment
    ? `${attachment.kind === "image" ? "[Picha]" : "[Voice Note]"} ${lastUserText}`.trim()
    : lastUserText;

  let currentUserId: string | null = null;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    currentUserId = user?.id ?? null;
  } catch {
    // Ignore if unauthenticated visitor
  }

  const logReply = (params: {
    reply: string;
    engine: string;
    matchedKbId?: number | null;
    needsReview?: boolean;
  }) => {
    if (!logQuestion) return;
    after(() =>
      recordAiChatLog({
        userId: currentUserId,
        question: logQuestion,
        reply: params.reply,
        engine: params.engine,
        matchedKbId: params.matchedKbId,
        hasImage: attachment?.kind === "image",
        hasVoice: attachment?.kind === "audio",
        needsReview: params.needsReview,
      }),
    );
  };

  // 1. UPANDE WA KWANZA: AI wa ndani (kwa ujumbe wa maandishi pekee)
  if (!attachment) {
    try {
      const localMatch = await tryLocalAiResponse(history);
      if (localMatch) {
        logReply({
          reply: localMatch.reply,
          engine: localMatch.matchedKbId ? "kb" : "local",
          matchedKbId: localMatch.matchedKbId ?? null,
        });
        return NextResponse.json({
          reply: localMatch.reply,
          imageUrl: localMatch.imageUrl ?? null,
          engine: localMatch.matchedKbId ? "kb" : "local",
        });
      }
    } catch (err) {
      console.error("Local AI error:", err);
    }
  }

  // 2. UPANDE WA PILI: Gemini Multimodal (Picha, Voice Note, na maswali mapana)
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const fallback = attachment
      ? "Samahani, uchakataji wa picha na voice note haupo hewani kwa muda mfupi. Tafadhali eleza kwa maandishi au tumia /dashboard/report."
      : await buildLocalFallbackReply(lastUserText);
    logReply({ reply: fallback, engine: "fallback", needsReview: true });
    return NextResponse.json({ reply: fallback, engine: "fallback" });
  }

  const kbEntries = await getActiveAiKnowledge();
  const fullSystemInstruction = `${BASE_SYSTEM_INSTRUCTION}${buildKnowledgeContextPrompt(kbEntries)}`;

  const sliced = history.slice(-6);
  const contents: GeminiContent[] = sliced.map((m, idx) => {
    const isLastUser = idx === sliced.length - 1 && m.role === "user";
    if (isLastUser && attachment) {
      const promptText =
        m.text.trim() ||
        (attachment.kind === "image"
          ? "Chunguza picha hii kutoka kwa mteja wa Kuzafasta, soma maelezo/namba yoyote muhimu ndani yake na umsaidie."
          : "Sikiliza voice note hii ya mteja wa Kuzafasta na umjibu kwa ufasaha.");
      return {
        role: "user",
        parts: [
          { inlineData: { mimeType: attachment.mimeType, data: attachment.data } },
          { text: promptText.slice(0, 1200) },
        ],
      };
    }
    return {
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.text.slice(0, 1200) }],
    };
  });

  if (contents.length === 0 && attachment) {
    contents.push({
      role: "user",
      parts: [
        { inlineData: { mimeType: attachment.mimeType, data: attachment.data } },
        {
          text:
            attachment.kind === "image"
              ? "Chunguza picha hii ya mteja na umsaidie."
              : "Sikiliza voice note hii ya mteja na umjibu.",
        },
      ],
    });
  }

  try {
    for (let step = 0; step < 4; step++) {
      const res = await fetch(GEMINI_MODEL_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: fullSystemInstruction }] },
          contents,
          tools: [{ functionDeclarations: AI_TOOL_DECLARATIONS }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 600 },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });

      const data = (await res.json()) as {
        error?: { message?: string };
        candidates?: { content?: { parts?: GeminiPart[] } }[];
      };

      if (!res.ok) {
        console.error("External AI fallback triggered:", data.error?.message ?? res.statusText);
        const fallback = attachment
          ? "Imeshindikana kusoma picha/sauti kwa sasa. Tafadhali andika tatizo kwa ufupi au tuma kupitia /dashboard/report."
          : await buildLocalFallbackReply(lastUserText);
        logReply({ reply: fallback, engine: "fallback", needsReview: true });
        return NextResponse.json({ reply: fallback, engine: "fallback" });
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

        const kbSuggest = text ? matchKnowledgeEntry(lastUserText, kbEntries) : null;
        if (text) {
          logReply({
            reply: text,
            engine: "gemini",
            matchedKbId: kbSuggest?.id ?? null,
            needsReview: !kbSuggest && Boolean(lastUserText),
          });
          return NextResponse.json({
            reply: text,
            imageUrl: kbSuggest?.image_url ?? null,
            engine: "gemini",
          });
        }

        const fallback = await buildLocalFallbackReply(lastUserText);
        logReply({ reply: fallback, engine: "fallback", needsReview: true });
        return NextResponse.json({ reply: fallback, engine: "fallback" });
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

    const fallback = await buildLocalFallbackReply(lastUserText);
    logReply({ reply: fallback, engine: "fallback", needsReview: true });
    return NextResponse.json({ reply: fallback, engine: "fallback" });
  } catch (err) {
    console.error("External AI error, using local fallback:", err);
    const fallback = attachment
      ? "Mtandao umesuasua wakati wa kusoma faili lako. Jaribu tena au andika kwa maandishi."
      : await buildLocalFallbackReply(lastUserText);
    logReply({ reply: fallback, engine: "fallback", needsReview: true });
    return NextResponse.json({ reply: fallback, engine: "fallback" });
  }
}
