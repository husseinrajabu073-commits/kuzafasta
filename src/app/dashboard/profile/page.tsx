import { Suspense } from "react";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/utils/supabase/admin";
import { Bi } from "@/components/bi";
import { PageSkeleton } from "@/components/skeleton";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Wasifu Wangu" };

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950">
          <Bi sw="Wasifu Wangu" en="My Profile" />
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          <Bi
            sw="Sasisha picha, username, namba ya simu, PIN au futa akaunti yako."
            en="Update your photo, username, phone number, PIN or delete your account."
          />
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ProfileLoader />
      </Suspense>
    </div>
  );
}

async function ProfileLoader() {
  const profile = await requireProfile();
  let hasPin = false;
  const admin = createAdminClient();
  if (admin) {
    const { data } = await admin.auth.admin.getUserById(profile.id);
    hasPin = Boolean(data.user?.app_metadata?.pin_hash);
  }
  return <ProfileForm profile={profile} hasPin={hasPin} />;
}
