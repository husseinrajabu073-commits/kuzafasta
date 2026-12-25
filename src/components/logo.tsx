import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-1.5 font-extrabold tracking-tight sm:gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white shadow-[4px_4px_10px_#c7d0dd,-4px_-4px_10px_#ffffff] sm:h-11 sm:w-11">
        <Image
          src="/kuzafasta-logo.png"
          alt="Kuzafasta Logo"
          width={48}
          height={48}
          className="h-full w-full object-contain"
          priority
        />
      </span>
      <span className="text-[15px] text-slate-950 max-[335px]:hidden sm:text-lg">
        Kuza<span className="text-emerald-600">fasta</span>
      </span>
    </Link>
  );
}
