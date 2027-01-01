import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Barlow_Condensed, Funnel_Display } from "next/font/google";
import { Nav } from "@/components/Nav";
import { ServiceWorker } from "@/components/ServiceWorker";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/config";
import "./globals.css";

const text = Atkinson_Hyperlegible_Next({ variable: "--font-atkinson", adjustFontFallback: false, subsets: ["latin", "latin-ext"] });
const title = Funnel_Display({ variable: "--font-funnel", subsets: ["latin", "latin-ext"] });
const stamp = Barlow_Condensed({ variable: "--font-stamp", weight: ["600", "700"], subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: APP_DESCRIPTION,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0f3f4b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${text.variable} ${title.variable} ${stamp.variable}`}>
      <body>{children}<Nav /><ServiceWorker /></body>
    </html>
  );
}
