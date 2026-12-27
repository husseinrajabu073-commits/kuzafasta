import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { AppShell, type NavItem } from "@/components/app-shell";
import { AdminLiveSync } from "@/components/live-sync";
import { requireAdmin } from "@/lib/admin-auth";
import { adminLogoutAction } from "@/app/admin/actions";

const NAV: NavItem[] = [
  { href: "/admin", label: "Muhtasari", labelEn: "Overview", icon: "admin" },
  { href: "/admin/users", label: "Watumiaji", labelEn: "Users", icon: "users" },
  { href: "/admin/services", label: "Huduma", labelEn: "Services", icon: "services" },
  { href: "/admin/orders", label: "Oda Zote", labelEn: "All Orders", icon: "allorders" },
  { href: "/admin/payments", label: "Malipo", labelEn: "Payments", icon: "payments" },
  { href: "/admin/affiliates", label: "Alika & Pata 5%", labelEn: "Affiliate (5%)", icon: "affiliate" },
  { href: "/admin/resellers", label: "Reseller API", labelEn: "Reseller API", icon: "api" },
  { href: "/admin/child-panels", label: "Child Panels", labelEn: "Child Panels", icon: "childpanel" },
  { href: "/admin/reports", label: "Ripoti za Matatizo", labelEn: "Issue Reports", icon: "report" },
  { href: "/admin/ai", label: "Mafunzo ya AI", labelEn: "AI Training", icon: "bot" },
  { href: "/", label: "Rudi Mwanzo", labelEn: "Back Home", icon: "dashboard" },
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
