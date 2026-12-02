import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { PWARegister } from "@/components/PWARegister";

export const metadata: Metadata = { title: { default: "Anchor CRM", template: "%s · Anchor CRM" }, description: "Gestão comercial privada da Anchor Studio.", robots: { index: false, follow: false }, icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" }, appleWebApp: { capable: true, title: "Anchor CRM", statusBarStyle: "black-translucent" } };
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F7F7F5" }, { media: "(prefers-color-scheme: dark)", color: "#0C0C0E" }] };

const themeScript = `try{var t=localStorage.getItem('anchor-crm-theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}<PWARegister /></body>
    </html>
  );
}
