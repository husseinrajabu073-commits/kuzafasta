import Link from "next/link";
import { Settings } from "lucide-react";
import { Logo } from "@/components/logo";

export const metadata = { title: "Mipangilio Inahitajika" };

export default function SetupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#eef2f6] px-4">
      <div className="neu max-w-lg p-8">
        <Logo />
        <div className="mt-6 flex items-center gap-2 text-amber-700">
          <Settings className="h-5 w-5" />
          <h1 className="text-xl font-bold text-slate-950">Supabase bado haijaunganishwa</h1>
        </div>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>Fungua faili <code className="font-semibold text-emerald-700">.env.local</code> kwenye folda ya project.</li>
          <li>Weka <code className="font-semibold text-emerald-700">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> kutoka Supabase → Connect.</li>
          <li>Endesha <code className="font-semibold text-emerald-700">supabase/schema.sql</code> kwenye Supabase → SQL Editor.</li>
          <li>Zima na uwashe upya server (<code className="font-semibold text-emerald-700">npm run dev</code>).</li>
        </ol>
        <Link href="/" className="btn-ghost mt-6">Rudi Mwanzo</Link>
      </div>
    </div>
  );
}
