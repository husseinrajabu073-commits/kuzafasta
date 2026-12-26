import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/utils/supabase/server";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import type { SupportReport } from "@/lib/types";
import { ReportIssueClient } from "./report-client";

export const metadata = { title: "Ripoti Tatizo" };

export default function ReportPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Ripoti Tatizo" en="Report an Issue" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Pata msaada wa haraka kupitia Kuzafasta AI au tuma ripoti yenye screenshot kwa Admin."
            en="Get instant help from Kuzafasta AI or submit a screenshot report to Admin."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ReportLoader />
      </Suspense>
    </div>
  );
}

async function ReportLoader() {
  const profile = await requireProfile();
  const supabase = await createClient();

  let pastReports: SupportReport[] = [];
  try {
    const { data, error } = await supabase
      .from("support_reports")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(30);
    if (!error && data) {
      pastReports = data as SupportReport[];
    }
  } catch {
    // Table may not be migrated yet
  }

  return (
    <ReportIssueClient
      defaultPhone={profile.phone ?? ""}
      pastReports={pastReports}
    />
  );
}
