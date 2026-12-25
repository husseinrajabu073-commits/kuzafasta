import Image from "next/image";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { formatTZS } from "@/lib/format";
import { UserLiveSync } from "@/components/live-sync";

export async function UserChip() {
  const profile = await requireProfile();
  const initial = (profile.full_name || profile.email || "U").charAt(0).toUpperCase();
  return (
    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
      <UserLiveSync userId={profile.id} />
      <Link href="/dashboard/add-funds" className="neu-sm flex shrink-0 items-center gap-1 !rounded-full px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs">
        <Wallet className="h-3.5 w-3.5 shrink-0 text-emerald-600" /> {formatTZS(profile.balance)}
      </Link>
      <Link
        href="/dashboard/profile"
        title={profile.email ?? "Wasifu"}
        className="relative grid h-8 w-8 shrink-0 overflow-hidden place-items-center rounded-full bg-slate-950 text-sm font-bold text-emerald-400 shadow-[3px_3px_8px_#c7d0dd]"
      >
        {profile.avatar_url ? (
          <Image src={profile.avatar_url} alt={profile.full_name ?? "Wasifu"} fill className="object-cover" sizes="32px" />
        ) : (
          initial
        )}
      </Link>
    </div>
  );
}

export function UserChipFallback() {
  return <div className="h-8 w-40 animate-pulse rounded-full bg-slate-300/60" />;
}
