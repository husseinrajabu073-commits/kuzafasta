import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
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
import { PricingCatalog, type PricingItem } from "@/components/pricing-catalog";
import { PLATFORMS, PAYMENT_METHODS } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/env";
import { syncServicePricesWithJap } from "@/lib/pricing-guard";
import { createClient } from "@/utils/supabase/server";

const PLATFORM_ORDER = new Map<string, number>(PLATFORMS.map((p, i) => [p.id, i]));

const DEFAULT_PRICING: PricingItem[] = [
  { id: 1, platform: "instagram", name: "Instagram Followers - Quality", rate_per_1000: 8500, min_quantity: 10 },
  { id: 2, platform: "instagram", name: "Instagram Likes - Haraka", rate_per_1000: 1500, min_quantity: 50 },
  { id: 3, platform: "instagram", name: "Instagram Reel Views", rate_per_1000: 300, min_quantity: 100 },
  { id: 4, platform: "instagram", name: "Instagram Comments - Random", rate_per_1000: 5500, min_quantity: 10 },
  { id: 5, platform: "tiktok", name: "TikTok Followers", rate_per_1000: 6500, min_quantity: 10 },
  { id: 6, platform: "tiktok", name: "TikTok Likes", rate_per_1000: 2500, min_quantity: 10 },
  { id: 7, platform: "tiktok", name: "TikTok Views", rate_per_1000: 200, min_quantity: 100 },
  { id: 8, platform: "youtube", name: "YouTube Subscribers", rate_per_1000: 49000, min_quantity: 10 },
  { id: 9, platform: "youtube", name: "YouTube Views", rate_per_1000: 4500, min_quantity: 100 },
  { id: 10, platform: "youtube", name: "YouTube Likes", rate_per_1000: 2500, min_quantity: 50 },
  { id: 19, platform: "youtube", name: "YouTube Watch Time (Video Dakika 30+)", rate_per_1000: 65000, min_quantity: 100 },
  { id: 11, platform: "facebook", name: "Facebook Page Likes + Followers", rate_per_1000: 3000, min_quantity: 100 },
  { id: 12, platform: "facebook", name: "Facebook Post Likes", rate_per_1000: 2500, min_quantity: 10 },
  { id: 13, platform: "facebook", name: "Facebook Video Views", rate_per_1000: 1000, min_quantity: 100 },
  { id: 14, platform: "x", name: "X (Twitter) Followers", rate_per_1000: 5500, min_quantity: 10 },
  { id: 15, platform: "x", name: "X (Twitter) Likes", rate_per_1000: 2500, min_quantity: 10 },
  { id: 16, platform: "x", name: "X (Twitter) Views", rate_per_1000: 250, min_quantity: 100 },
  { id: 17, platform: "telegram", name: "Telegram Channel Members", rate_per_1000: 3500, min_quantity: 10 },
  { id: 18, platform: "telegram", name: "Telegram Post Views", rate_per_1000: 150, min_quantity: 10 },
];

const STEPS = [
  { icon: UserPlus, title: "Fungua Akaunti", text: "Jisajili bure kwa username na namba yako ya simu ndani ya sekunde 30." },
  { icon: Wallet, title: "Weka Salio", text: "Lipa papo hapo kwa M-Pesa, Airtel Money, Mixx by Yas au HaloPesa." },
  { icon: ShoppingCart, title: "Weka Oda", text: "Chagua huduma, bandika link yako, na uangalie akaunti yako ikikua." },
];

const FEATURES = [
  { icon: Zap, title: "Kasi ya Juu", text: "Oda nyingi zinaanza ndani ya dakika chache." },
  { icon: ShieldCheck, title: "Salama 100%", text: "Hatuombi password yako kamwe. Tunahitaji link tu." },
  { icon: Smartphone, title: "Lipa kwa Simu", text: "USSD Push moja kwa moja kwa mitandao yote." },
  { icon: Headphones, title: "Msaada 24/7", text: "Kuzafasta AI inakusaidia papo hapo kwa Kiswahili." },
];

const FAQS = [
  { q: "Kuzafasta ni nini?", a: "Kuzafasta ni SMM Panel (jukwaa la masoko ya mitandao ya kijamii) linalokusaidia kuongeza followers, likes, views, comments na subscribers kwenye Instagram, TikTok, YouTube, Facebook, X na Telegram kwa bei nafuu." },
  { q: "Je, mnahitaji password ya akaunti yangu?", a: "Hapana kabisa. Tunahitaji link ya profile, post au video tu. Usimpe mtu yeyote password yako." },
  { q: "Ninawezaje kuweka salio?", a: "Unaweza kulipa moja kwa moja kwa simu yako (USSD Push) kupitia M-Pesa, Airtel Money, Mixx by Yas au HaloPesa, na salio linaingia papo hapo." },
  { q: "Oda inachukua muda gani?", a: "Huduma nyingi zinaanza ndani ya dakika 0 hadi saa 2. Muda kamili unategemea huduma na idadi uliyoagiza." },
  { q: "Itakuwaje oda ikishindikana?", a: "Oda ikighairiwa, pesa yote inarudishwa kwenye salio lako moja kwa moja. Ikikamilika kwa sehemu (Partial), unarudishiwa kiasi kilichobaki." },
  { q: "Akaunti yangu inaweza kufungiwa?", a: "Huduma zetu zinatumia njia salama. Hakikisha akaunti yako iko Public wakati wa oda ili ifanye kazi vizuri." },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[#eef2f6] text-slate-900">
      {/* Floating Neumorphic Navbar */}
      <header className="sticky top-3 z-40 px-4">
        <nav className="neu mx-auto flex max-w-6xl items-center justify-between !rounded-2xl px-4 py-3 sm:px-6">
          <Logo />

          <div className="hidden items-center gap-2 md:flex">
            <a href="#" className="neu-inset flex items-center gap-1.5 !rounded-xl px-3.5 py-2 text-xs font-semibold text-emerald-700">
              <HomeIcon className="h-3.5 w-3.5" /> Mwanzo
            </a>
            <a href="#huduma" className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-950">Huduma</a>
            <a href="#bei" className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-950">Bei</a>
            <a href="#jinsi" className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-950">Hatua</a>
            <a href="#maswali" className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:text-slate-950">Maswali</a>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/login" className="btn-ghost !px-4 !py-2 !text-xs sm:!text-sm">
              Ingia
            </Link>
            <Link href="/register" className="btn-primary !px-4 !py-2 !text-xs sm:!text-sm">
              Jisajili
            </Link>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-12 lg:grid-cols-12 lg:pt-16">
          <div className="lg:col-span-6">
            <h1 className="text-4xl font-black leading-[1.1] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Kuza Mitandao Yako{" "}
              <span className="text-gradient">Haraka na Salama</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              Ongeza followers, likes, views, comments na subscribers kwenye Instagram, TikTok, YouTube,
              Facebook, X na Telegram. Lipa papo hapo kwa M-Pesa, Airtel Money, Mixx by Yas au HaloPesa.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/register" className="btn-primary !px-7 !py-3.5 !text-base">
                Anza Sasa <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#bei" className="btn-ghost !px-7 !py-3.5 !text-base">
                Angalia Bei
              </a>
            </div>

            <div className="mt-10 grid max-w-md grid-cols-4 gap-3 border-t border-slate-300/60 pt-6">
              {[
                ["10K+", "Oda"],
                ["19+", "Huduma"],
                ["6", "Mitandao"],
                ["24/7", "Msaada"],
              ].map(([n, l]) => (
                <div key={l}>
                  <div className="text-xl font-black text-slate-950 sm:text-2xl">{n}</div>
                  <div className="text-xs font-medium text-slate-500">{l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Neumorphic Showcase Card (White frame + Black live panel + floating mini cards) */}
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
                        <div className="text-[11px] font-medium text-slate-400">Salio la Wallet</div>
                        <div className="mt-0.5 text-xl font-black tracking-tight text-white tabular-nums sm:text-2xl">
                          TZS 50,000
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300">
                        <Wallet className="h-3 w-3" /> Tayari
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
                        <CheckCircle2 className="h-3 w-3" /> Imekamilika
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
                  {[
                    { icon: TrendingUp, title: "Ukuaji Halisi", sub: "Ubora wa juu" },
                    { icon: Zap, title: "Papo Hapo", sub: "Kasi ya haraka" },
                    { icon: Smartphone, title: "USSD Push", sub: "Lipa kwa simu" },
                    { icon: Clock, title: "Saa 24/7", sub: "Muda wote" },
                  ].map((item) => (
                    <div key={item.title} className="neu-sm flex items-center gap-3 p-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-700">
                        <item.icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-950">{item.title}</div>
                        <div className="truncate text-[11px] text-slate-500">{item.sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Column Feature Strip */}
        <section className="mx-auto max-w-6xl px-4 py-8">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="neu p-6 text-center transition hover:-translate-y-1">
                <div className="neu-sm mx-auto mb-4 grid h-12 w-12 place-items-center !rounded-2xl text-emerald-600">
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="font-bold text-slate-950">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Platforms */}
        <section id="huduma" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14">
          <SectionTitle eyebrow="Mitandao Tunayohudumia" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {PLATFORMS.map((p) => (
              <div key={p.id} className="neu group p-5 transition hover:-translate-y-1">
                <div className="mb-4 flex items-center justify-between">
                  <PlatformIcon platform={p.id} className="h-12 w-12 rounded-xl" />
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    Inapatikana
                  </span>
                </div>
                <h3 className="font-bold text-slate-950">{p.name}</h3>
                <p className="mt-1 text-xs text-slate-600 sm:text-sm">{p.tagline}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="bei" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14">
          <SectionTitle eyebrow="Bei Zetu" />
          <Suspense fallback={<PricingCatalog items={DEFAULT_PRICING} />}>
            <LivePricing />
          </Suspense>
        </section>

        {/* How it works */}
        <section id="jinsi" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14">
          <SectionTitle eyebrow="Jinsi Inavyofanya Kazi" />
          <div className="grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="neu relative p-6">
                <span className="absolute right-5 top-4 text-5xl font-black text-slate-300/60">0{i + 1}</span>
                <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-emerald-600 text-white shadow-md">
                  <s.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-950">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Payment methods */}
        <section className="mx-auto max-w-6xl px-4 py-8">
          <p className="mb-5 text-center text-sm font-semibold text-slate-600">Lipa kwa njia unayoipenda</p>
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
          <SectionTitle eyebrow="Maswali Yanayoulizwa Mara kwa Mara" />
          <div className="space-y-3.5">
            {FAQS.map((f) => (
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
            <h2 className="relative text-3xl font-extrabold text-white sm:text-4xl">Uko tayari kukua?</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-slate-300">
              Jiunge na wafanyabiashara, wasanii na influencers wanaotumia Kuzafasta kila siku.
            </p>
            <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/register" className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-7 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400">
                Jisajili Bure <ArrowRight className="h-5 w-5" />
              </Link>
              <OpenAiButton
                label="Uliza Kuzafasta AI"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              />
            </div>
            <ul className="relative mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-300">
              {["Hakuna ada ya kujiunga", "Oda zinaanza papo hapo 24/7", "Hatuombi password"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {t}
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
              <p className="mt-4 max-w-sm text-sm text-slate-600">
                Kuzafasta inakusaidia kukuza biashara na brand yako mtandaoni kwa haraka, kwa usalama na kwa bei nafuu.
              </p>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-bold text-slate-950">Viungo</h4>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><a href="#huduma" className="hover:text-emerald-700">Huduma</a></li>
                <li><a href="#bei" className="hover:text-emerald-700">Bei</a></li>
                <li><a href="#maswali" className="hover:text-emerald-700">Maswali</a></li>
                <li><Link href="/login" className="hover:text-emerald-700">Ingia</Link></li>
                <li><Link href="/privacy" className="hover:text-emerald-700">Sera ya Faragha</Link></li>
                <li><Link href="/terms" className="hover:text-emerald-700">Masharti ya Matumizi</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-bold text-slate-950">Msaada</h4>
              <OpenAiButton label="Kuzafasta AI" />
            </div>
          </div>
          <div className="mt-8 border-t border-slate-300/70 pt-5 text-center text-xs text-slate-500">
            © Kuzafasta. Haki zote zimehifadhiwa.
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

async function LivePricing() {
  await connection();
  let items = DEFAULT_PRICING;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      await syncServicePricesWithJap().catch(() => null);
      const { data } = await supabase
        .from("services")
        .select("id, platform, name, description, rate_per_1000, min_quantity")
        .eq("is_active", true)
        .order("id", { ascending: true });
      if (data && data.length > 0) {
        items = ([...data] as PricingItem[]).sort((a, b) => {
          const pa = PLATFORM_ORDER.get(a.platform) ?? 99;
          const pb = PLATFORM_ORDER.get(b.platform) ?? 99;
          if (pa !== pb) return pa - pb;
          return Number(a.id) - Number(b.id);
        });
      }
    } catch {
      // Fallback to default pricing list
    }
  }
  return <PricingCatalog items={items} />;
}
