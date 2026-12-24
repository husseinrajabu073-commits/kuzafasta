import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata = {
  title: "Sera ya Faragha | Kuzafasta",
  description: "Sera ya Faragha ya Kuzafasta kuhusu matumizi na ulinzi wa taarifa za watumiaji.",
};

export default function PrivacyPolicyPage() {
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
              Sera ya Faragha (Privacy Policy)
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Inaeleza jinsi Kuzafasta inavyokusanya, kutumia na kulinda taarifa zako.
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-base font-bold text-slate-950">1. Taarifa Tunazokusanya</h2>
            <p>
              Unapojisajili au kuingia Kuzafasta (kwa Username/Simu na PIN au kupitia Google), tunakusanya tu taarifa muhimu za kukuwezesha kutumia huduma zetu: jina (username), namba ya simu au barua pepe ya kuingia, picha ya wasifu (ukichagua kuweka), na kumbukumbu za miamala na oda zako ndani ya jukwaa letu.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-base font-bold text-slate-950">2. Hatuombi Neno la Siri la Mitandao Yako</h2>
            <p>
              Kuzafasta haiombi kamwe nenosiri (password) la akaunti zako za Instagram, TikTok, YouTube, Facebook, X, Telegram, au akaunti yako ya Google. Tunahitaji kiungo (link/username ya umma) cha ukurasa unaotaka kuongeza huduma pekee.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-base font-bold text-slate-950">3. Matumizi ya Taarifa</h2>
            <p>
              Taarifa zako zinatumika kukamilisha maagizo yako ya SMM, kuthibitisha malipo ya Mobile Money, kulinda akaunti yako dhidi ya matumizi yasiyoidhinishwa, na kukupa msaada kupitia mfumo wa Kuzafasta. Hatuuzi wala hatugawi taarifa zako za siri kwa wahusika wa nje wasiohusika na utoaji wa huduma.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700">
            <h2 className="text-base font-bold text-slate-950">4. Usalama na Kufuta Akaunti</h2>
            <p>
              PIN zako zote zinahifadhiwa kwa usimbaji fiche salama (cryptographic hash), na kikao chako kinalindwa. Unaweza kubadilisha taarifa zako, PIN yako, au kufuta akaunti yako na data zake muda wowote kupitia ukurasa wa{" "}
              <Link href="/dashboard/profile" className="font-semibold text-emerald-700 hover:underline">
                Wasifu Wangu
              </Link>
              .
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
