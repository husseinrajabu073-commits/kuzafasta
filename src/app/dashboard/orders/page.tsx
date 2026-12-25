import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { Bi } from "@/components/bi";
import { OrdersTable } from "@/components/orders-table";
import { PageSkeleton } from "@/components/skeleton";
import type { Order } from "@/lib/types";

export const metadata = { title: "Historia ya Oda" };

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Historia ya Oda" en="Order History" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi sw="Fuatilia hali ya oda zako zote hapa." en="Track the status of all your orders here." />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <OrdersList />
      </Suspense>
    </div>
  );
}

async function OrdersList() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("*")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(200);
  return <OrdersTable orders={(data ?? []) as Order[]} />;
}
