"use client";

import { useActionState } from "react";
import { Loader2, Save } from "lucide-react";
import { PLATFORMS } from "@/lib/constants";
import { FormMessage } from "@/components/form-message";
import { saveServiceAction } from "@/app/admin/actions";
import type { Service } from "@/lib/types";

export type ServicePrefill = {
  platform: string;
  name: string;
  rate_per_1000: number;
  min_quantity: number;
  max_quantity: number;
  provider_service_id: string;
  description: string;
};

export function ServiceForm({ service, prefill }: { service?: Service; prefill?: ServicePrefill }) {
  const [state, action, pending] = useActionState(saveServiceAction, null);
  const initial = service ?? prefill;

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {service && <input type="hidden" name="id" value={service.id} />}
      <div>
        <label className="label">Mtandao</label>
        <select name="platform" defaultValue={initial?.platform ?? "instagram"} className="input">
          {PLATFORMS.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-1 lg:col-span-3">
        <label className="label">Jina la Huduma</label>
        <input name="name" required defaultValue={initial?.name} placeholder="Instagram Followers - Quality" className="input" />
      </div>
      <div>
        <label className="label">Bei / 1,000 (TZS)</label>
        <input name="rate_per_1000" type="number" step="any" min={0} required defaultValue={initial?.rate_per_1000} className="input" />
      </div>
      <div>
        <label className="label">Kiwango cha Chini</label>
        <input name="min_quantity" type="number" min={1} required defaultValue={initial?.min_quantity ?? 100} className="input" />
      </div>
      <div>
        <label className="label">Kiwango cha Juu</label>
        <input name="max_quantity" type="number" min={1} required defaultValue={initial?.max_quantity ?? 10000} className="input" />
      </div>
      <div>
        <label className="label">Provider Service ID</label>
        <input name="provider_service_id" defaultValue={initial?.provider_service_id ?? ""} placeholder="Mfano: 1234" className="input" />
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <label className="label">Maelezo</label>
        <textarea name="description" rows={2} defaultValue={initial?.description ?? ""} className="input" />
      </div>
      <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-4">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" name="is_active" defaultChecked={service?.is_active ?? true} className="h-4 w-4 accent-emerald-600" />
          Huduma iko hai (inaonekana kwa wateja)
        </label>
        <button disabled={pending} className="btn-primary">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {service ? "Hifadhi Mabadiliko" : "Ongeza Huduma"}
        </button>
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <FormMessage error={state?.error} message={state?.message} />
      </div>
    </form>
  );
}
