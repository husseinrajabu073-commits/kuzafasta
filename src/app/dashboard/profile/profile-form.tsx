"use client";

import { useActionState, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { FormMessage } from "@/components/form-message";
import { ImageUploader } from "@/components/image-uploader";
import { updateProfileAction } from "./actions";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [state, action, pending] = useActionState(updateProfileAction, null);

  return (
    <form action={action} className="card max-w-2xl space-y-5">
      <input type="hidden" name="avatar_url" value={avatarUrl} />

      <div>
        <label className="label">Picha ya Wasifu</label>
        <ImageUploader
          label="Pakia Picha Mpya"
          initialUrl={avatarUrl}
          onUploaded={(url) => setAvatarUrl(url)}
        />
      </div>

      <div>
        <label className="label" htmlFor="full_name">Username</label>
        <input id="full_name" name="full_name" required defaultValue={profile.full_name ?? ""} className="input" />
      </div>

      <div>
        <label className="label" htmlFor="phone">Namba ya Simu</label>
        <input id="phone" name="phone" type="tel" defaultValue={profile.phone ?? ""} placeholder="0712345678" className="input" />
      </div>

      <FormMessage error={state?.error} message={state?.message} />

      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {pending ? "Inahifadhi..." : "Hifadhi Wasifu"}
      </button>
    </form>
  );
}
