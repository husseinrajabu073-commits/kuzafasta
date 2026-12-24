"use client";

import { createContext, useCallback, useContext, useSyncExternalStore } from "react";
import { TRANSLATIONS, type Lang } from "@/lib/i18n";

const STORAGE_KEY = "kuzafasta_lang";
const listeners = new Set<() => void>();

function getClientLang(): Lang {
  if (typeof window === "undefined") return "sw";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "sw") return saved;
  } catch {
    // Ignore storage read errors
  }
  return "sw";
}

function getServerLang(): Lang {
  return "sw";
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

type LanguageContextValue = {
  lang: Lang;
  setLang: (next: Lang) => void;
  t: (typeof TRANSLATIONS)["sw"] | (typeof TRANSLATIONS)["en"];
};

const LanguageContext = createContext<LanguageContextValue>({
  lang: "sw",
  setLang: () => {},
  t: TRANSLATIONS.sw,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getClientLang, getServerLang);

  const setLang = useCallback((next: Lang) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.cookie = `${STORAGE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
    } catch {
      // Ignore storage write errors
    }
    listeners.forEach((cb) => cb());
  }, []);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
