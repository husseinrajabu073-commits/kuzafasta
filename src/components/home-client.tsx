"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Clock,
  Headphones,
  UserPlus,
  Wallet,
  ShoppingCart,
  ChevronDown,
  Smartphone,
  TrendingUp,
  Home as HomeIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { KuzafastaAI } from "@/components/kuzafasta-ai";
import { OpenAiButton } from "@/components/open-ai-button";
import { PlatformIcon } from "@/components/platform-icon";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useLanguage } from "@/components/language-provider";
import { PLATFORMS, PAYMENT_METHODS } from "@/lib/constants";

const FEATURE_ICONS = [Zap, ShieldCheck, Smartphone, Headphones];
const PILL_ICONS = [TrendingUp, Zap, Smartphone, Clock];
const STEP_ICONS = [UserPlus, Wallet, ShoppingCart];

export function HomeClient({ pricingSlot }: { pricingSlot: React.ReactNode }) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen overflow-x-clip bg-[#eef2f6] text-slate-900">
      {/* Floating Neumorphic Navbar */}
      <header className="sticky top-3 z-40 px-2.5 sm:px-4">
        <nav className="neu mx-auto flex max-w-6xl items-center justify-between gap-2 !rounded-2xl px-3 py-2.5 sm:px-6 sm:py-3">
          <Logo />

          <div className="hidden items-center gap-2 md:flex">
            <a
              href="#"
              className="neu-inset flex items-center gap-1.5 !rounded-xl px-3.5 py-2 text-xs font-semibold text-emerald-700"
            >
              <HomeIcon className="h-3.5 w-3.5" /> {t.nav.home}
            </a>
            <a
              href="#huduma"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-950"
            >
              {t.nav.services}
            </a>
            <a
              href="#bei"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-950"
            >
              {t.nav.pricing}
            </a>
            <a
              href="#jinsi"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-950"
            >
              {t.nav.steps}
            </a>
            <a
              href="#maswali"
              className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-950"
            >
              {t.nav.faq}
            </a>
            <LanguageSwitcher />
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="md:hidden">
              <LanguageSwitcher compact />
            </div>
            <Link href="/login" className="btn-ghost whitespace-nowrap !px-2.5 !py-1.5 !text-[11px] sm:!px-4 sm:!py-2 sm:!text-sm">
              {t.nav.login}
            </Link>
            <Link href="/register" className="btn-primary whitespace-nowrap !px-3 !py-1.5 !text-[11px] sm:!px-4 sm:!py-2 sm:!text-sm">
              {t.nav.register}
            </Link>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-12 lg:grid-cols-12 lg:pt-16">
          <div className="lg:col-span-6">
            <h1 className="text-4xl font-black leading-[1.1] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              {t.hero.titleStart}{" "}
              <span className="text-gradient">{t.hero.titleHighlight}</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/register" className="btn-primary !px-7 !py-3.5 !text-base">
                {t.hero.ctaStart} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#bei" className="btn-ghost !px-7 !py-3.5 !text-base">
                {t.hero.ctaPricing}
              </a>
            </div>

            <div className="mt-10 grid max-w-md grid-cols-4 gap-3 border-t border-slate-300/60 pt-6">
              {t.hero.stats.map((item) => (
                <div key={item.l}>
                  <div className="text-xl font-black text-slate-950 sm:text-2xl">{item.n}</div>
                  <div className="text-xs font-medium text-slate-500">{item.l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Neumorphic Showcase Card */}
          <div className="lg:col-span-6">
            <div className="neu p-4 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-12">
                {/* Sleek Black Panel Mockup */}
                <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-br from-slate-950 via-[#08131d] to-[#041610] p-4 text-white shadow-xl sm:col-span-7 sm:p-5">
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-emerald-500/20 blur-2xl"
                  />

                  <div className="relative">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-400">
                        Kuzafasta Panel
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                        </span>
                        Live
                      </span>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3">
                      <div>
                        <div className="text-[11px] font-medium text-slate-400">{t.hero.walletLabel}</div>
                        <div className="mt-0.5 text-xl font-black tracking-tight text-white tabular-nums sm:text-2xl">
                          TZS 50,000
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300">
                        <Wallet className="h-3 w-3" /> {t.hero.ready}
                      </span>
                    </div>
                  </div>

                  <div className="relative mt-3.5 space-y-2">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <PlatformIcon platform="instagram" className="h-6 w-6 rounded-md" />
                          <span className="truncate font-semibold text-slate-100">Instagram Followers</span>
                        </div>
                        <span className="shrink-0 font-bold text-emerald-400 tabular-nums">+1,000</span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300" />
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400 tabular-nums">80%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] p-2.5 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <PlatformIcon platform="tiktok" className="h-6 w-6 rounded-md" />
                        <span className="truncate font-semibold text-slate-100">TikTok Views</span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" /> {t.hero.completed}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] p-2.5 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <PlatformIcon platform="youtube" className="h-6 w-6 rounded-md" />
                        <span className="truncate font-semibold text-slate-100">YouTube Subscribers</span>
                      </div>
                      <span className="shrink-0 font-bold text-emerald-400 tabular-nums">+500</span>
                    </div>
                  </div>
                </div>

                {/* 4 Floating Neumorphic Pills */}
                <div className="flex flex-col justify-between gap-3 sm:col-span-5">
                  {t.hero.pills.map((item, i) => {
                    const Icon = PILL_ICONS[i];
                    return (
                      <div key={item.title} className="neu-sm flex items-center gap-3 p-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-700">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-950">{item.title}</div>
                          <div className="truncate text-[11px] text-slate-500">{item.sub}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Column Feature Strip */}
        <section className="mx-auto max-w-6xl px-4 py-8">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {t.features.map((f, i) => {
              const Icon = FEATURE_ICONS[i];
              return (
                <div key={f.title} className="neu p-6 text-center transition hover:-translate-y-1">
                  <div className="neu-sm mx-auto mb-4 grid h-12 w-12 place-items-center !rounded-2xl text-emerald-600">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-bold text-slate-950">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600">{f.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Platforms */}
        <section id="huduma" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14">
          <SectionTitle eyebrow={t.sections.platformsEyebrow} />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {PLATFORMS.map((p) => (
              <div key={p.id} className="neu group p-5 transition hover:-translate-y-1">
                <div className="mb-4 flex items-center justify-between">
                  <PlatformIcon platform={p.id} className="h-12 w-12 rounded-xl" />
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    {t.sections.available}
                  </span>
                </div>
                <h3 className="font-bold text-slate-950">{p.name}</h3>
                <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                  {t.sections.platformTaglines[p.id] ?? p.tagline}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="bei" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14">
          <SectionTitle eyebrow={t.sections.pricingEyebrow} />
          {pricingSlot}
        </section>

        {/* How it works */}
        <section id="jinsi" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14">
          <SectionTitle eyebrow={t.sections.stepsEyebrow} />
          <div className="grid gap-5 md:grid-cols-3">
            {t.steps.map((s, i) => {
              const Icon = STEP_ICONS[i];
              return (
                <div key={s.title} className="neu relative p-6">
                  <span className="absolute right-5 top-4 text-5xl font-black text-slate-300/60">
                    0{i + 1}
                  </span>
                  <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-emerald-600 text-white shadow-md">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-950">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{s.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Payment methods */}
        <section className="mx-auto max-w-6xl px-4 py-8">
          <p className="mb-5 text-center text-sm font-semibold text-slate-600">{t.sections.paymentsTitle}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {PAYMENT_METHODS.map((m) => (
              <span key={m.id} className="neu-sm !rounded-full px-4 py-2 text-sm font-semibold text-slate-900">
                {m.name}
              </span>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="maswali" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-14">
          <SectionTitle eyebrow={t.sections.faqEyebrow} />
          <div className="space-y-3.5">
            {t.faqs.map((f) => (
              <details key={f.q} className="neu group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-slate-950">
                  {f.q}
                  <ChevronDown className="h-5 w-5 shrink-0 text-emerald-600 transition group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Black & Green Contrast CTA */}
        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="relative overflow-hidden rounded-3xl bg-slate-950 p-8 text-center text-white shadow-[12px_12px_28px_#c5cedb,-8px_-8px_20px_#ffffff] sm:p-14">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[460px] -translate-x-1/2 rounded-full bg-emerald-500/20 blur-[90px]" />
            <h2 className="relative text-3xl font-extrabold text-white sm:text-4xl">{t.cta.title}</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-slate-300">{t.cta.subtitle}</p>
            <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-7 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                {t.cta.register} <ArrowRight className="h-5 w-5" />
              </Link>
              <OpenAiButton
                label={t.cta.askAi}
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              />
            </div>
            <ul className="relative mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-300">
              {t.cta.bullets.map((b) => (
                <li key={b} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {b}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      {/* Neumorphic Footer */}
      <footer className="px-4 pb-8 pt-6">
        <div className="neu mx-auto max-w-6xl p-6 sm:p-10">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <Logo />
              <p className="mt-4 max-w-sm text-sm text-slate-600">{t.footer.about}</p>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-bold text-slate-950">{t.footer.linksHeading}</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#huduma" className="hover:text-emerald-700">{t.nav.services}</a></li>
                <li><a href="#bei" className="hover:text-emerald-700">{t.nav.pricing}</a></li>
                <li><a href="#maswali" className="hover:text-emerald-700">{t.nav.faq}</a></li>
                <li><Link href="/login" className="hover:text-emerald-700">{t.nav.login}</Link></li>
                <li><Link href="/privacy" className="hover:text-emerald-700">{t.footer.privacy}</Link></li>
                <li><Link href="/terms" className="hover:text-emerald-700">{t.footer.terms}</Link></li>
                <li><Link href="/dashboard/report" className="hover:text-emerald-700">{t.footer.reportIssue}</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-bold text-slate-950">{t.footer.supportHeading}</h4>
              <OpenAiButton label="Kuzafasta AI" />
            </div>
          </div>
          <div className="mt-8 border-t border-slate-300/70 pt-5 text-center text-xs text-slate-500">
            {t.footer.copyright}
          </div>
        </div>
      </footer>

      <KuzafastaAI />
    </div>
  );
}

function SectionTitle({ eyebrow, title, subtitle }: { eyebrow: string; title?: string; subtitle?: string }) {
  return (
    <div className="mb-10 text-center">
      <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">{eyebrow}</div>
      {title && <h2 className="text-3xl font-black text-slate-950 sm:text-4xl">{title}</h2>}
      {subtitle && <p className="mt-2.5 text-slate-600">{subtitle}</p>}
    </div>
  );
}
