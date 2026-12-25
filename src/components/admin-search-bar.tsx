"use client";

import { useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { useLanguage } from "@/components/language-provider";

export function AdminSearchBar({
  initialQuery = "",
  placeholderSw = "Tafuta kwa jina, namba ya simu, au ID...",
  placeholderEn = "Search by name, phone number, or ID...",
  resultCount,
}: {
  initialQuery?: string;
  placeholderSw?: string;
  placeholderEn?: string;
  resultCount?: number;
}) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState(initialQuery);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSubmitted = useRef(initialQuery.trim());

  function navigateQuery(next: string) {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const trimmed = next.trim();
    if (trimmed === lastSubmitted.current) return;
    lastSubmitted.current = trimmed;

    const url = trimmed ? `${pathname}?q=${encodeURIComponent(trimmed)}` : pathname;
    startTransition(() => {
      router.replace(url, { scroll: false });
    });
  }

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.value;
    setValue(next);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      navigateQuery(next);
    }, 280);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigateQuery(value);
  }

  function clear() {
    setValue("");
    navigateQuery("");
  }

  return (
    <form
      onSubmit={onSubmit}
      className="card flex flex-wrap items-center gap-2.5 !p-3 sm:flex-nowrap"
    >
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={value}
          onChange={onChange}
          placeholder={isEn ? placeholderEn : placeholderSw}
          className="input !pl-10 !pr-9 !py-2.5 text-sm"
          aria-label={isEn ? placeholderEn : placeholderSw}
        />
        {value && (
          <button
            type="button"
            onClick={clear}
            aria-label={isEn ? "Clear search" : "Futa utafutaji"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        {initialQuery.trim() && resultCount !== undefined && (
          <span className="whitespace-nowrap rounded-full bg-slate-200/80 px-3 py-1.5 text-xs font-bold text-slate-700">
            {isEn ? `${resultCount} found` : `Matokeo: ${resultCount}`}
          </span>
        )}
        <button
          type="submit"
          disabled={isPending}
          className="btn-primary !px-4 !py-2.5 !text-xs"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {isEn ? "Search" : "Tafuta"}
        </button>
      </div>
    </form>
  );
}
