import { Suspense } from "react";
import { AppShell, type NavItem } from "@/components/app-shell";
import { UserChip, UserChipFallback } from "@/components/user-chip";
import { KuzafastaAI } from "@/components/kuzafasta-ai";

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashibodi", labelEn: "Dashboard", icon: "dashboard" },
  { href: "/dashboard/new-order", label: "Oda Mpya", labelEn: "New Order", icon: "new" },
  { href: "/dashboard/orders", label: "Historia ya Oda", labelEn: "Order History", icon: "orders" },
  { href: "/dashboard/add-funds", label: "Weka Salio", labelEn: "Add Funds", icon: "funds" },
  { href: "/dashboard/api", label: "API ya Wauzaji", labelEn: "Reseller API", icon: "api" },
  { href: "/dashboard/child-panel", label: "Child Panel", labelEn: "Child Panel", icon: "childpanel" },
  { href: "/dashboard/affiliate", label: "Alika & Pata 5%", labelEn: "Affiliate (5%)", icon: "affiliate" },
  { href: "/dashboard/profile", label: "Wasifu Wangu", labelEn: "My Profile", icon: "profile" },
  { href: "/dashboard/report", label: "Ripoti Tatizo", labelEn: "Report an Issue", icon: "report" },
  { href: "#kuzafasta-ai", label: "Msaada (Kuzafasta AI)", labelEn: "Support (Kuzafasta AI)", icon: "support", action: "open-ai" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      nav={NAV}
      title="Akaunti Yangu"
      titleEn="My Account"
      header={
        <Suspense fallback={<UserChipFallback />}>
          <UserChip />
        </Suspense>
      }
    >
      {children}
      <KuzafastaAI />
    </AppShell>
  );
}
