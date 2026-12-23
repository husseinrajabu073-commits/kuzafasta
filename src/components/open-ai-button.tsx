"use client";

import { Bot } from "lucide-react";

export function OpenAiButton({
  label = "Kuzafasta AI",
  className = "inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("kuzafasta:open-ai"))}
      className={className}
    >
      <Bot className="h-4 w-4" /> {label}
    </button>
  );
}
