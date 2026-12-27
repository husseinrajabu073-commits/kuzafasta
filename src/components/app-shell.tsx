"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  PlusCircle,
  ListOrdered,
  Wallet,
  LifeBuoy,
  Users,
  Package,
  ClipboardList,
  CreditCard,
  ShieldCheck,
  Menu,
  X,
  LogOut,
  User,
  Code2,
  Gift,
  MessageSquareWarning,
  Bot,
  Globe,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/format";
import { logoutAction } from "@/app/(auth)/actions";

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  new: PlusCircle,
  orders: ListOrdered,
  funds: Wallet,
  support: LifeBuoy,
  users: Users,
  services: Package,
  allorders: ClipboardList,
  payments: CreditCard,
  admin: ShieldCheck,
  profile: User,
  api: Code2,
  affiliate: Gift,
  report: MessageSquareWarning,
  bot: Bot,
  childpanel: Globe,
};

export type NavItem = {
  href: string;
  label: string;
  labelEn?: string;
  icon: keyof typeof ICONS;
  external?: boolean;
  action?: "open-ai";
};

export function AppShell({
  nav,
  title,
  titleEn,
  header,
  onLogout,
  children,
}: {
  nav: NavItem[];
  title: string;
  titleEn?: string;
  header: React.ReactNode;
  onLogout?: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { lang } = useLanguage();

  const isActive = (href: string) =>
    href === "/dashboard" || href === "/admin" ? pathname === href : pathname.startsWith(href);

  const links = (
    <nav className="flex flex-1 flex-col gap-2">
      {nav.map((item) => {
        const Icon = ICONS[item.icon];
        const active = !item.external && isActive(item.href);
        const text = lang === "en" && item.labelEn ? item.labelEn : item.label;
        const cls = cn(
          "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
          active
            ? "neu-inset font-semibold text-emerald-700"
            : "text-slate-600 hover:bg-white/60 hover:text-slate-950",
        );
        return item.action === "open-ai" ? (
          <button
            key={item.href}
            type="button"
            onClick={() => {
              setOpen(false);
              window.dispatchEvent(new Event("kuzafasta:open-ai"));
            }}
            className={cls}
          >
            <Icon className="h-5 w-5 text-emerald-600" /> {text}
          </button>
        ) : item.external ? (
          <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" className={cls}>
            <Icon className="h-5 w-5 text-emerald-600" /> {text}
          </a>
        ) : (
          <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={cls}>
            <Icon className={cn("h-5 w-5", active ? "text-emerald-600" : "text-slate-500")} /> {text}
          </Link>
        );
      })}
    </nav>
  );

  const sidebarBottom = (
    <div className="space-y-2 border-t border-slate-300/60 pt-3">
      <LanguageSwitcher dropUp fullWidth />
      <form action={onLogout ?? logoutAction}>
        <button className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700">
          <LogOut className="h-5 w-5" /> {lang === "en" ? "Sign Out" : "Toka"}
        </button>
      </form>
    </div>
  );

  const headerTitle = lang === "en" && titleEn ? titleEn : title;

  return (
    <div className="flex min-h-screen w-full min-w-0 overflow-x-clip bg-[#eef2f6]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/80 bg-[#eef2f6] p-4 shadow-[4px_0_16px_#d8dfe9] lg:flex">
        <div className="mb-8 px-2 pt-1">
          <Logo href="/dashboard" />
        </div>
        {links}
        {sidebarBottom}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-72 max-w-[85vw] flex-col border-r border-white/80 bg-[#eef2f6] p-4 shadow-2xl">
            <div className="mb-8 flex items-center justify-between px-2 pt-1">
              <Logo href="/dashboard" />
              <button onClick={() => setOpen(false)} aria-label="Funga menyu" className="neu-sm p-2 text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            {links}
            {sidebarBottom}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-white/80 bg-[#eef2f6]/90 px-2.5 py-2.5 backdrop-blur-xl min-[360px]:px-4 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button onClick={() => setOpen(true)} aria-label="Fungua menyu" className="neu-sm shrink-0 p-2 text-slate-800 lg:hidden">
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-xs font-semibold text-slate-700 max-[300px]:hidden sm:text-sm">
              {headerTitle}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageSwitcher compact />
            {header}
          </div>
        </header>
        <main className="relative min-w-0 flex-1 px-2.5 py-4 min-[360px]:px-4 sm:px-6 sm:py-6 lg:px-8">
          <div className="mx-auto w-full min-w-0 max-w-6xl 2xl:max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
