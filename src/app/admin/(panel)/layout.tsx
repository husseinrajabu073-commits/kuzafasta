import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { AppShell, type NavItem } from "@/components/app-shell";
import { AdminLiveSync } from "@/components/live-sync";
import { requireAdmin } from "@/lib/admin-auth";
import { adminLogoutAction } from "@/app/admin/actions";

const NAV: NavItem[] = [
  { href: "/admin", label: "Muhtasari", icon: "admin" },
  { href: "/admin/users", label: "Watumiaji", icon: "users" },
  { href: "/admin/services", label: "Huduma", icon: "services" },
  { href: "/admin/orders", label: "Oda Zote", icon: "allorders" },
  { href: "/admin/payments", label: "Malipo", icon: "payments" },
  { href: "/admin/affiliates", label: "Affiliate", icon: "affiliate" },
  { href: "/", label: "Rudi Mwanzo", icon: "dashboard" },
];

async function AdminGuardBadge() {
  await requireAdmin();
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-3.5 py-1.5 text-xs font-bold text-emerald-400 shadow-sm">
      <ShieldCheck className="h-3.5 w-3.5" /> Admin Live <AdminLiveSync />
    </span>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      nav={NAV}
      title="Admin Panel"
      onLogout={adminLogoutAction}
      header={
        <Suspense fallback={<div className="h-8 w-28 animate-pulse rounded-full bg-slate-300/60" />}>
          <AdminGuardBadge />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
