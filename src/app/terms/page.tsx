import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata = {
  title: "Masharti ya Matumizi | Kuzafasta",
  description: "Masharti na vigezo vya kutumia huduma za Kuzafasta.",
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#eef2f6] px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Logo />
          <Link href="/" className="btn-ghost !px-4 !py-2 text-xs">
            ← Rudi Mwanzo
          </Link>
        </div>

        <article className="neu space-y-5 p-6 sm:p-8">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-950 sm:text-3xl">
              Masharti ya Matumizi (Terms of Service)
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Vigezo vya kutumia huduma za Kuzafasta.
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-base font-bold text-slate-950">1. Matumizi Sahihi</h2>
            <p>
              Kwa kuunda akaunti na kutumia Kuzafasta, unakubali kutumia huduma zetu kwa shughuli halali pekee. Ni marufuku kutumia huduma hizi kwa maudhui yanayovunja sheria au kuwasilisha viungo vya akaunti zilizowekwa binafsi (Private) wakati wa kuweka oda.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-base font-bold text-slate-950">2. Malipo, Salio na Oda</h2>
            <p>
              Malipo yote yanayofanywa kwa Mobile Money (M-Pesa, Airtel Money, Mixx by Yas, HaloPesa) yanaongezwa moja kwa moja kwenye wallet yako ya Kuzafasta. Ikiwa oda itafutwa au kukamilika nusu (Partial/Cancelled), kiasi kilichobaki kinarudishwa moja kwa moja kwenye salio la wallet yako ndani ya mfumo kwa matumizi ya kuagizia huduma nyingine.
            </p>
          </section>

          <section className="space-y-2 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-sm leading-relaxed text-slate-800">
            <h2 className="text-base font-bold text-slate-950">
              3. Hakuna Huduma ya Refund wala Kutoa Pesa (No Refund &amp; No Withdrawal)
            </h2>
            <p>
              Baada ya kuweka salio kwenye wallet yako ya Kuzafasta,{" "}
              <strong>hakuna huduma ya kurudishiwa pesa (No Refund) wala kutoa pesa (No Withdrawal)</strong>{" "}
              kwenda kwenye simu au benki. Pesa uliyoweka kwenye wallet inatumika{" "}
              <strong>kununulia huduma zilizopo kwenye mfumo wa Kuzafasta pekee</strong>. Tafadhali hakikisha umekagua kiasi unachotaka kuweka kabla ya kuthibitisha malipo yako.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-base font-bold text-slate-950">4. Usalama wa Akaunti</h2>
            <p>
              Mtumiaji ana wajibu wa kutunza siri ya PIN yake au akaunti yake ya Google iliyounganishwa. Mfumo una haki ya kuzuia majaribio ya kuingia yanayoonyesha dalili za kiusalama ili kulinda salio la mtumiaji.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-base font-bold text-slate-950">5. Mawasiliano</h2>
            <p>
              Kwa maswali au msaada kuhusu huduma au oda yoyote, tumia msaidizi wa{" "}
              <Link href="/" className="font-semibold text-emerald-700 hover:underline">
                Kuzafasta AI
              </Link>{" "}
              ndani ya tovuti saa 24/7.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
