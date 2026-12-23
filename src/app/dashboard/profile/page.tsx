import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { PageSkeleton } from "@/components/skeleton";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Wasifu Wangu" };

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">Wasifu Wangu</h1>
        <p className="mt-1 text-sm text-slate-600">Sasisha picha yako, jina na namba ya simu.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ProfileLoader />
      </Suspense>
    </div>
  );
}

async function ProfileLoader() {
  const profile = await requireProfile();
  return <ProfileForm profile={profile} />;
}
