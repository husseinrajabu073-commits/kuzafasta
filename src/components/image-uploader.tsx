"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, Copy, ImagePlus, Loader2 } from "lucide-react";
import { FormMessage } from "@/components/form-message";

export function ImageUploader({
  label = "Pakia Picha",
  initialUrl,
  onUploaded,
  showCopy = false,
}: {
  label?: string;
  initialUrl?: string | null;
  onUploaded?: (url: string) => void;
  showCopy?: boolean;
}) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | undefined>();

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(undefined);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/images/upload", { method: "POST", body: form });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setError(json.error ?? "Imeshindikana kupakia picha.");
      } else {
        setUrl(json.url);
        onUploaded?.(json.url);
      }
    } catch {
      setError("Tatizo la mtandao wakati wa kupakia picha.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function copyUrl() {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="btn-ghost cursor-pointer !px-4 !py-2 !text-xs">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin text-emerald-600" /> : <ImagePlus className="h-4 w-4 text-emerald-600" />}
          {uploading ? "Inapakia..." : label}
          <input type="file" accept="image/*" disabled={uploading} onChange={handleFile} className="hidden" />
        </label>
        {url && showCopy && (
          <div className="neu-inset flex min-w-0 flex-1 items-center gap-2 px-3 py-1.5 text-xs">
            <span className="truncate font-mono text-slate-700">{url}</span>
            <button type="button" onClick={copyUrl} className="shrink-0 font-semibold text-emerald-700 hover:text-emerald-800">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        )}
      </div>

      {url && (
        <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-white shadow-md">
          <Image src={url} alt="Picha iliyopakiwa" fill className="object-cover" sizes="96px" />
        </div>
      )}

      <FormMessage error={error} />
    </div>
  );
}
