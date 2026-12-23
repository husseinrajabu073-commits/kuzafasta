import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#eef2f6] px-4 py-10">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-md">{children}</div>
      <Link href="/" className="mt-8 text-sm font-medium text-slate-600 hover:text-emerald-700">
        ← Rudi Ukurasa wa Mwanzo
      </Link>
    </div>
  );
}
