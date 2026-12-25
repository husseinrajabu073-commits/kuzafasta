"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/format";
import type { Lang } from "@/lib/i18n";

const OPTIONS: { code: Lang; label: string; short: string }[] = [
  { code: "sw", label: "Swahili", short: "SW" },
  { code: "en", label: "English", short: "EN" },
];

export function LanguageSwitcher({
  compact = false,
  dropUp = false,
  fullWidth = false,
}: {
  compact?: boolean;
  dropUp?: boolean;
  fullWidth?: boolean;
}) {
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const current = OPTIONS.find((o) => o.code === lang) ?? OPTIONS[0];

  return (
    <div ref={rootRef} className={cn("relative", fullWidth && "w-full")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Chagua lugha / Choose language"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-xl text-sm font-medium text-slate-600 transition hover:bg-white/60 hover:text-slate-950",
          compact
            ? "neu-sm !rounded-full px-2 py-1 text-[11px] font-bold sm:px-2.5 sm:py-1.5 sm:text-xs"
            : fullWidth
              ? "w-full justify-between px-3.5 py-2.5"
              : "px-3.5 py-2",
        )}
      >
        <span className="inline-flex items-center gap-1 sm:gap-2">
          <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-600 sm:h-4 sm:w-4" />
          <span>{compact ? current.short : current.label}</span>
        </span>
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div
          className={cn(
            "neu absolute z-50 w-36 overflow-hidden !rounded-2xl border border-white/80 bg-[#eef2f6] p-1.5 shadow-xl",
            dropUp ? "bottom-full left-0 mb-2" : "right-0 top-full mt-2",
            fullWidth && "w-full",
          )}
        >
          {OPTIONS.map((opt) => {
            const active = opt.code === lang;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  setLang(opt.code);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition",
                  active
                    ? "bg-slate-950 text-white"
                    : "text-slate-700 hover:bg-white/80 hover:text-slate-950",
                )}
              >
                <span>{opt.label}</span>
                {active && <Check className="h-3.5 w-3.5 text-emerald-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
