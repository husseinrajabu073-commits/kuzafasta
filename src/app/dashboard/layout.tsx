import { Suspense } from "react";
import { AppShell, type NavItem } from "@/components/app-shell";
import { UserChip, UserChipFallback } from "@/components/user-chip";
import { KuzafastaAI } from "@/components/kuzafasta-ai";

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashibodi", icon: "dashboard" },
  { href: "/dashboard/new-order", label: "Oda Mpya", icon: "new" },
  { href: "/dashboard/orders", label: "Historia ya Oda", icon: "orders" },
  { href: "/dashboard/add-funds", label: "Weka Salio", icon: "funds" },
  { href: "/dashboard/api", label: "API ya Wauzaji", icon: "api" },
  { href: "/dashboard/profile", label: "Wasifu Wangu", icon: "profile" },
  { href: "#kuzafasta-ai", label: "Msaada (Kuzafasta AI)", icon: "support", action: "open-ai" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      nav={NAV}
      title="Akaunti Yangu"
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
