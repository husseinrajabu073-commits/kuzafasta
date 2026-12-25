import Link from "next/link";
import { Suspense } from "react";
import { Wallet, PlusCircle, ListOrdered, Clock, TrendingUp, ArrowRight } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { formatTZS, formatNumber } from "@/lib/format";
import { Bi } from "@/components/bi";
import { OrdersTable } from "@/components/orders-table";
import { PageSkeleton } from "@/components/skeleton";
import type { Order } from "@/lib/types";

export const metadata = { title: "Dashibodi" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("*")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });
  const orders = (data ?? []) as Order[];

  const spent = orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + Number(o.cost), 0);
  const active = orders.filter((o) => o.status === "pending" || o.status === "in_progress").length;
  const firstName = (profile.full_name || "Rafiki").split(" ")[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950 sm:text-3xl">
          <Bi sw="Habari" en="Hello" />, {firstName} 👋
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Hiki ndicho kinachoendelea kwenye akaunti yako leo."
            en="Here is what's happening with your account today."
          />
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Black + Green Wallet Card */}
        <div className="relative overflow-hidden rounded-2xl bg-slate-950 p-6 text-white shadow-[10px_10px_24px_#c7d0dd,-6px_-6px_16px_#ffffff] lg:col-span-1">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="relative flex items-center gap-2 text-sm text-slate-300">
            <Wallet className="h-4 w-4 text-emerald-400" />
            <Bi sw="Salio la Wallet" en="Wallet Balance" />
          </div>
          <div className="relative mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {formatTZS(profile.balance)}
          </div>
          <Link href="/dashboard/add-funds" className="relative mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400">
            <PlusCircle className="h-4 w-4" /> <Bi sw="Weka Salio" en="Add Funds" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          <Stat icon={ListOrdered} labelSw="Jumla ya Oda" labelEn="Total Orders" value={formatNumber(orders.length)} />
          <Stat icon={Clock} labelSw="Oda Zinazoendelea" labelEn="Active Orders" value={formatNumber(active)} />
          <Stat icon={TrendingUp} labelSw="Jumla ya Matumizi" labelEn="Total Spent" value={formatTZS(spent)} />
          <Link href="/dashboard/new-order" className="card group flex flex-col justify-between transition hover:-translate-y-0.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-700">
              <PlusCircle className="h-5 w-5" />
            </span>
            <div>
              <div className="mt-3 font-bold text-slate-950">
                <Bi sw="Weka Oda Mpya" en="Place New Order" />
              </div>
              <div className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <Bi sw="Anza sasa" en="Start now" /> <ArrowRight className="h-3 w-3" />
              </div>
            </div>
          </Link>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-950">
            <Bi sw="Oda za Hivi Karibuni" en="Recent Orders" />
          </h2>
          <Link href="/dashboard/orders" className="text-sm font-semibold text-emerald-700 hover:underline">
            <Bi sw="Ona zote →" en="View all →" />
          </Link>
        </div>
        <OrdersTable orders={orders.slice(0, 5)} />
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  labelSw,
  labelEn,
  value,
}: {
  icon: typeof Wallet;
  labelSw: string;
  labelEn: string;
  value: string;
}) {
  return (
    <div className="card">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-950 text-emerald-400">
        <Icon className="h-5 w-5" />
      </span>
      <div className="mt-3 text-xl font-extrabold text-slate-950 sm:text-2xl">{value}</div>
      <div className="text-xs font-medium text-slate-500">
        <Bi sw={labelSw} en={labelEn} />
      </div>
    </div>
  );
}
