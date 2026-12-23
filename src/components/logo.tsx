import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-extrabold tracking-tight">
      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-white shadow-[4px_4px_10px_#c7d0dd,-4px_-4px_10px_#ffffff]">
        <Image
          src="/kuzafasta-logo.png"
          alt="Kuzafasta Logo"
          width={48}
          height={48}
          className="h-full w-full object-contain"
          priority
        />
      </span>
      <span className="text-lg text-slate-950">
        Kuza<span className="text-emerald-600">fasta</span>
      </span>
    </Link>
  );
}
