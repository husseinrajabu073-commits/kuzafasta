"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/utils/supabase/client";

export function UserLiveSync({ userId }: { userId: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`kf-user-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles", filter: `id=eq.${userId}` },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `user_id=eq.${userId}` },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions", filter: `user_id=eq.${userId}` },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "services" },
        () => router.refresh(),
      )
      .subscribe();

    const syncNow = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/orders/sync", { method: "POST" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          updatedOrders?: number;
          creditedDeposits?: number;
          updatedPrices?: number;
        };
        if (
          (json.updatedOrders ?? 0) > 0 ||
          (json.creditedDeposits ?? 0) > 0 ||
          (json.updatedPrices ?? 0) > 0
        ) {
          router.refresh();
        }
      } catch {
        // Ignore transient offline errors
      }
    };

    const bootTimer = setTimeout(() => {
      void syncNow();
    }, 1_500);
    const timer = setInterval(() => {
      void syncNow();
    }, 20_000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void syncNow();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(bootTimer);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [userId, router]);

  return (
    <span
      title="Masasisho ya moja kwa moja (Real-time)"
      className="hidden items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 sm:inline-flex"
    >
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" /> Live
    </span>
  );
}

export function AdminLiveSync() {
  const router = useRouter();

  useEffect(() => {
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/admin/smm/sync", { method: "POST" });
        if (!res.ok) return;
        const json = (await res.json()) as {
          updated?: number;
          updatedPrices?: number;
          creditedDeposits?: number;
        };
        if (
          (json.updated ?? 0) > 0 ||
          (json.updatedPrices ?? 0) > 0 ||
          (json.creditedDeposits ?? 0) > 0
        ) {
          router.refresh();
        }
      } catch {
        // Ignore transient errors
      }
    };

    const bootTimer = setTimeout(() => {
      void tick();
    }, 1_500);
    const timer = setInterval(() => {
      void tick();
    }, 20_000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void tick();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(bootTimer);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  return <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" title="Admin Live" />;
}
