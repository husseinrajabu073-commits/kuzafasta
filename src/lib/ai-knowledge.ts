import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createAdminClient } from "@/utils/supabase/admin";
import type { AiKnowledge } from "@/lib/types";

export const GEMINI_MODEL_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

async function fetchActiveKnowledgeRaw(): Promise<AiKnowledge[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  try {
    const { data, error } = await admin
      .from("ai_knowledge")
      .select("*")
      .eq("is_active", true)
      .order("hit_count", { ascending: false })
      .order("id", { ascending: false })
      .limit(100);
    if (error || !data) return [];
    return data as AiKnowledge[];
  } catch {
    return [];
  }
}

export async function getActiveAiKnowledge(): Promise<AiKnowledge[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("ai-knowledge");
  return fetchActiveKnowledgeRaw();
}

export function matchKnowledgeEntry(
  userText: string,
  entries: AiKnowledge[],
): AiKnowledge | null {
  const norm = userText.toLowerCase().trim();
  if (!norm || entries.length === 0) return null;

  const userWords = new Set(
    norm
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3),
  );

  let best: { item: AiKnowledge; score: number } | null = null;

  for (const item of entries) {
    let score = 0;
    for (const kw of item.keywords) {
      const k = kw.trim().toLowerCase();
      if (!k) continue;
      if (norm.includes(k)) {
        score += k.includes(" ") ? 6 : 3;
      }
    }

    const topicWords = item.topic
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    for (const tw of topicWords) {
      if (userWords.has(tw)) score += 2;
    }

    if (score >= 4 && (!best || score > best.score)) {
      best = { item, score };
    }
  }

  return best?.item ?? null;
}

export async function recordAiChatLog(input: {
  userId: string | null;
  question: string;
  reply: string;
  engine: string;
  matchedKbId?: number | null;
  hasImage?: boolean;
  hasVoice?: boolean;
  needsReview?: boolean;
}) {
  const admin = createAdminClient();
  if (!admin) return;

  try {
    await admin.from("ai_chat_logs").insert({
      user_id: input.userId,
      question: input.question.slice(0, 1500),
      reply: input.reply.slice(0, 2500),
      engine: input.engine,
      matched_kb_id: input.matchedKbId ?? null,
      has_image: Boolean(input.hasImage),
      has_voice: Boolean(input.hasVoice),
      needs_review: Boolean(input.needsReview),
    });

    if (input.matchedKbId) {
      const { data: row } = await admin
        .from("ai_knowledge")
        .select("hit_count")
        .eq("id", input.matchedKbId)
        .maybeSingle();
      if (row) {
        await admin
          .from("ai_knowledge")
          .update({ hit_count: Number(row.hit_count ?? 0) + 1 })
          .eq("id", input.matchedKbId);
      }
    }
  } catch {
    // Non-fatal if ai_chat_logs table hasn't been migrated yet
  }
}

export function buildKnowledgeContextPrompt(entries: AiKnowledge[]): string {
  if (entries.length === 0) return "";
  const lines = entries.slice(0, 35).map((e) => {
    const imgNote = e.image_url ? ` [Picha ya mwongozo: ${e.image_url}]` : "";
    return `- [${e.topic}] (Keywords: ${e.keywords.join(", ")}): ${e.answer}${imgNote}`;
  });
  return `\n\nMAFUNZO RASMI KUTOKA KWA ADMIN WA KUZAFASTA (Yafuate kwa usawa):\n${lines.join("\n")}`;
}
