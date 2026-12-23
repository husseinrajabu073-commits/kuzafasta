import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/constants";

export function WhatsAppFloat() {
  return (
    <a
      href={whatsappLink()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Wasiliana nasi WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-[6px_6px_16px_rgba(22,163,74,0.4),-4px_-4px_12px_#ffffff] transition hover:scale-105 hover:bg-emerald-500"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">Msaada WhatsApp</span>
    </a>
  );
}
