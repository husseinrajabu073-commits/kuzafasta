import { AlertTriangle, CheckCircle2 } from "lucide-react";

export function FormMessage({ error, message }: { error?: string; message?: string }) {
  if (error) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <span>{error}</span>
      </div>
    );
  }
  if (message) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <span>{message}</span>
      </div>
    );
  }
  return null;
}
