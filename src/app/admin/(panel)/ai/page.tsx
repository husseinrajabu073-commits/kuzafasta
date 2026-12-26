import { Suspense } from "react";
import { BookOpen, Bot, MessageCircle } from "lucide-react";
import { getAdminDb } from "@/lib/admin-auth";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { formatNumber } from "@/lib/format";
import type { AiKnowledge } from "@/lib/types";
import { AiTrainerClient } from "./ai-trainer-client";

export const metadata = { title: "Mafunzo ya AI" };

export default function AdminAiPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Mafunzo ya AI (AI Trainer)" en="AI Training & Knowledge Base" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Fundisha Kuzafasta AI kwa maandishi, picha au voice note na usimamie maktaba ya maarifa."
            en="Train Kuzafasta AI with text, images, or voice notes and manage its knowledge base."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <AiTrainerLoader />
      </Suspense>
    </div>
  );
}

async function AiTrainerLoader() {
  const db = await getAdminDb();

  const [kbRes, logsRes] = await Promise.all([
    db
      .from("ai_knowledge")
      .select("*")
      .order("hit_count", { ascending: false })
      .order("id", { ascending: false })
      .limit(200),
    db
      .from("ai_chat_logs")
      .select("id, engine")
      .order("created_at", { ascending: false })
      .limit(400),
  ]);

  if (kbRes.error || logsRes.error) {
    return (
      <div className="card border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
        Majedwali ya <code>ai_knowledge</code> na <code>ai_chat_logs</code> bado hayajaongezwa
        kwenye Supabase SQL Editor. Endesha kipande cha <b>Sehemu ya 9</b> kutoka{" "}
        <code>supabase/schema.sql</code> kisha uonyeshe upya ukurasa huu.
      </div>
    );
  }

  const knowledge = (kbRes.data ?? []) as AiKnowledge[];
  const logs = (logsRes.data ?? []) as Array<{ id: number; engine: string }>;

  const localOrKbCount = logs.filter((l) => l.engine === "local" || l.engine === "kb").length;
  const activeKbCount = knowledge.filter((k) => k.is_active).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-emerald-400">
            <MessageCircle className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(logs.length)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Jumla ya Mazungumzo" en="Total Chats Logged" />
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <Bot className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(localOrKbCount)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Majibu ya Ndani (0 Cost)" en="Local & KB Replies" />
            </div>
          </div>
        </div>

        <div className="card flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-700">
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <div className="text-2xl font-extrabold text-slate-950">{formatNumber(activeKbCount)}</div>
            <div className="text-xs font-medium text-slate-500">
              <Bi sw="Maarifa Yaliyo Hai" en="Active Knowledge" />
            </div>
          </div>
        </div>
      </div>

      <AiTrainerClient knowledge={knowledge} />
    </div>
  );
}
