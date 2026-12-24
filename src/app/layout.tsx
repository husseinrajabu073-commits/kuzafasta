import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LanguageProvider } from "@/components/language-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Kuzafasta - Kuza Mitandao Yako ya Kijamii Haraka",
    template: "%s | Kuzafasta",
  },
  description:
    "Kuzafasta ni SMM Panel ya Tanzania: ongeza followers, likes, views na subscribers kwenye Instagram, TikTok, YouTube, Facebook, X na Telegram. Lipa kwa M-Pesa, Airtel Money, Mixx by Yas na HaloPesa.",
  icons: {
    icon: "/kuzafasta-logo.png",
    apple: "/kuzafasta-logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#eef2f6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="sw"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
