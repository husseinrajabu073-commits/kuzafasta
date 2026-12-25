"use client";

import { useLanguage } from "@/components/language-provider";

export function Bi({ sw, en }: { sw: string; en: string }) {
  const { lang } = useLanguage();
  return <>{lang === "en" ? en : sw}</>;
}
