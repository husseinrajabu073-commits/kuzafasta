import {
  Camera,
  Music2,
  PlayCircle,
  ThumbsUp,
  AtSign,
  Send,
  Globe,
  type LucideIcon,
} from "lucide-react";

export type PlatformId =
  | "instagram"
  | "tiktok"
  | "youtube"
  | "facebook"
  | "x"
  | "telegram"
  | "website";

export const PLATFORMS: {
  id: PlatformId;
  name: string;
  icon: LucideIcon;
  color: string; // tailwind gradient classes
  tagline: string;
}[] = [
  { id: "instagram", name: "Instagram", icon: Camera, color: "from-pink-500 to-orange-400", tagline: "Followers, Likes, Views, Profile Visits" },
  { id: "tiktok", name: "TikTok", icon: Music2, color: "from-cyan-400 to-fuchsia-500", tagline: "Followers, Likes, Views, Story Views" },
  { id: "youtube", name: "YouTube", icon: PlayCircle, color: "from-red-500 to-red-700", tagline: "Subscribers, Views, Likes" },
  { id: "facebook", name: "Facebook", icon: ThumbsUp, color: "from-blue-500 to-blue-700", tagline: "Page Likes, Post Likes, Story & Video Views" },
  { id: "x", name: "X (Twitter)", icon: AtSign, color: "from-slate-300 to-slate-500", tagline: "Followers, Likes, Views" },
  { id: "telegram", name: "Telegram", icon: Send, color: "from-sky-400 to-sky-600", tagline: "Members, Post Views" },
  { id: "website", name: "Website Traffic", icon: Globe, color: "from-emerald-500 to-teal-700", tagline: "Website Visitors & Direct Traffic" },
];

export function getPlatform(id: string) {
  return PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0];
}

export type OrderStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "partial"
  | "cancelled";

export const ORDER_STATUSES: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: "Inasubiri", className: "bg-amber-100 text-amber-800 ring-amber-300" },
  in_progress: { label: "Inaendelea", className: "bg-slate-900 text-white ring-slate-900" },
  completed: { label: "Imekamilika", className: "bg-emerald-100 text-emerald-800 ring-emerald-300" },
  partial: { label: "Sehemu", className: "bg-slate-200 text-slate-800 ring-slate-300" },
  cancelled: { label: "Imeghairiwa", className: "bg-rose-100 text-rose-800 ring-rose-300" },
};

export const PAYMENT_METHODS = [
  { id: "mpesa", name: "M-Pesa", provider: "Vodacom", color: "from-emerald-600 to-green-500" },
  { id: "airtel", name: "Airtel Money", provider: "Airtel", color: "from-slate-900 to-slate-700" },
  { id: "mixx", name: "Mixx by Yas", provider: "Yas (Tigo)", color: "from-emerald-500 to-teal-600" },
  { id: "halopesa", name: "HaloPesa", provider: "Halotel", color: "from-slate-800 to-emerald-700" },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]["id"];

export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "255700000000";

export function whatsappLink(message = "Habari Kuzafasta, nahitaji msaada.") {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
