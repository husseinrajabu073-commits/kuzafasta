import { cn } from "@/lib/format";

export function PlatformIcon({
  platform,
  className = "h-10 w-10 rounded-xl",
}: {
  platform: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden shadow-sm",
        className,
      )}
    >
      {platform === "instagram" && <InstagramSvg />}
      {platform === "tiktok" && <TikTokSvg />}
      {platform === "youtube" && <YouTubeSvg />}
      {platform === "facebook" && <FacebookSvg />}
      {platform === "x" && <XSvg />}
      {platform === "telegram" && <TelegramSvg />}
      {platform === "website" && <WebsiteSvg />}
    </span>
  );
}

function InstagramSvg() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-full w-full"
      style={{
        background:
          "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285aeb 90%)",
      }}
      aria-label="Instagram"
    >
      <rect
        x="11"
        y="11"
        width="26"
        height="26"
        rx="7.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
      />
      <circle cx="24" cy="24" r="6.2" fill="none" stroke="#ffffff" strokeWidth="3" />
      <circle cx="31.5" cy="16.5" r="1.8" fill="#ffffff" />
    </svg>
  );
}

function TikTokSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-label="TikTok">
      <rect width="48" height="48" fill="#09090b" />
      <path
        d="M34.2 19.6a9 9 0 0 1-5.4-1.8v8.4a7.6 7.6 0 1 1-6.5-7.5v3.9a3.8 3.8 0 1 0 2.7 3.6V10.5h3.8a5.4 5.4 0 0 0 5.4 5.2v3.9Z"
        fill="#ffffff"
      />
    </svg>
  );
}

function YouTubeSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-label="YouTube">
      <rect width="48" height="48" fill="#ff0000" />
      <path d="M20 16.5 L33 24 L20 31.5 Z" fill="#ffffff" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function FacebookSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-label="Facebook">
      <rect width="48" height="48" fill="#1877f2" />
      <path
        d="M29.4 25.5l.8-5.2h-5v-3.4c0-1.4.7-2.8 2.9-2.8h2.3V9.7s-2.1-.4-4-.4c-4.1 0-6.8 2.5-6.8 7v4h-4.6v5.2h4.6V39h5.6V25.5h4.2Z"
        fill="#ffffff"
      />
    </svg>
  );
}

function XSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-label="X">
      <rect width="48" height="48" fill="#09090b" />
      <path
        d="M29.9 12h4.1l-9 10.3L35.6 36h-8.3l-6.5-8.5L13.4 36H9.3l9.6-11L8.8 12h8.5l5.9 7.8L29.9 12Zm-1.4 21.6h2.3L16 14.3h-2.5l15 19.3Z"
        fill="#ffffff"
      />
    </svg>
  );
}

function TelegramSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-label="Telegram">
      <rect width="48" height="48" fill="#229ed9" />
      <path
        d="M34.8 14.5 11.9 23.3c-1.5.6-1.5 1.5-.3 1.9l5.9 1.8 13.6-8.6c.6-.4 1.2-.2.7.2l-11 9.9-.4 6c.6 0 .9-.3 1.2-.6l3-2.9 6.2 4.6c1.1.6 2 .3 2.2-1l4-18.9c.4-1.6-.6-2.3-2.2-1.2Z"
        fill="#ffffff"
      />
    </svg>
  );
}

function WebsiteSvg() {
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-label="Website Traffic">
      <rect width="48" height="48" fill="#059669" />
      <circle cx="24" cy="24" r="13" fill="none" stroke="#ffffff" strokeWidth="2.6" />
      <ellipse cx="24" cy="24" rx="6.2" ry="13" fill="none" stroke="#ffffff" strokeWidth="2.4" />
      <path d="M11.8 20h24.4M11.8 28h24.4" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
