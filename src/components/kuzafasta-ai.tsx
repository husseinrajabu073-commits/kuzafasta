"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bot, Loader2, Send, X } from "lucide-react";
import { cn } from "@/lib/format";

type Msg = { role: "user" | "assistant"; text: string };

const STARTERS = [
  "Bei za huduma zikoje?",
  "Nimeweka pesa lakini haijaingia",
  "Nisaidie kuweka oda",
  "Salio langu ni ngapi?",
];

export function KuzafastaAI() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      text: "Habari! Mimi ni Kuzafasta AI. Naweza kujibu maswali yako, kukagua malipo yaliyokwama kwenye Add Funds, au kukusaidia kuweka oda papo hapo. Nikusaidieje leo?",
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("kuzafasta:open-ai", onOpen);
    return () => window.removeEventListener("kuzafasta:open-ai", onOpen);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  async function sendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const next: Msg[] = [...messages, { role: "user", text: trimmed }];
    setMessages(next);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const json = (await res.json()) as { reply?: string; error?: string };
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: json.reply || json.error || "Samahani, jaribu tena.",
        },
      ]);
      router.refresh();
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Tatizo la mtandao. Jaribu tena." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Fungua Kuzafasta AI"
          className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#00e676] text-slate-950 shadow-[0_8px_28px_rgba(0,230,118,0.55),-4px_-4px_12px_#ffffff] transition hover:scale-105 active:scale-95"
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
            {/* Back SMS bubble */}
            <path
              d="M9.5 8.5c-3.3 0-6 2.3-6 5.2 0 1.3.5 2.5 1.5 3.4L4.2 20l3-1c.7.2 1.5.4 2.3.4 3.3 0 6-2.3 6-5.2s-2.7-5.7-6-5.7Z"
              className="fill-slate-950"
            />
            {/* Front SMS bubble with green cutout border */}
            <path
              d="M14.5 4.2c3.5 0 6.3 2.5 6.3 5.5 0 1.4-.6 2.7-1.6 3.7l.7 2.8-3-1c-.8.3-1.6.4-2.4.4-3.5 0-6.3-2.5-6.3-5.5s2.8-5.9 6.3-5.9Z"
              className="fill-slate-950 stroke-[#00e676]"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00e676] opacity-75" />
            <span className="relative inline-flex h-4 w-4 rounded-full border-2 border-slate-950 bg-[#00e676]" />
          </span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 flex h-[540px] max-h-[82vh] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-white/80 bg-[#eef2f6] shadow-[14px_14px_32px_#bec7d5,-8px_-8px_20px_#ffffff]">
          {/* Header */}
          <div className="flex items-center justify-between bg-slate-950 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-slate-950">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-extrabold">Kuzafasta AI</div>
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Msaidizi wa Saa 24/7
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Funga Kuzafasta AI"
              className="rounded-full bg-white/10 p-2 text-slate-300 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex",
                  m.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                    m.role === "user"
                      ? "rounded-br-sm bg-slate-950 text-white shadow-sm"
                      : "neu-sm rounded-bl-sm text-slate-800",
                  )}
                >
                  {m.text}
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void sendText(s)}
                    className="neu-sm !rounded-full px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:text-emerald-800"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="neu-sm flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                  Inachakata...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendText(input);
            }}
            className="flex items-center gap-2 border-t border-slate-300/60 bg-[#eef2f6] p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Uliza swali, kagua malipo au agiza..."
              className="input !rounded-full !py-2.5 !text-xs"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Tuma ujumbe"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-600 text-white shadow-md transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
