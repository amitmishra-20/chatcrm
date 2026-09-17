import type { Metadata, Viewport } from "next";
import { Lexend, Figtree, JetBrains_Mono, Geist } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import AppProvider from "@/providers/AppProvider";
import QueryProvider from "@/providers/QueryProvider";
import { VISIBLE_TOASTS, TOAST_DURATION_MS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const lexend = Lexend({
  variable: "--font-lexend",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: "ChatCRM",
  description: "Conversational CRM and Order Management Platform",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.png",
    shortcut: "/favicon.ico",
    apple: "/icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ChatCRM",
  },
  openGraph: {
    title: "ChatCRM",
    description: "Quotations, orders and payments handled where your customers already are — on WhatsApp.",
    url: "/",
    siteName: "ChatCRM",
    locale: "en_US",
    type: "website",
    images: [{ url: "/icon.png", width: 512, height: 512, alt: "ChatCRM" }],
  },
  twitter: {
    card: "summary",
    title: "ChatCRM",
    description: "Conversational CRM and Order Management Platform.",
    images: ["/icon.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full", "antialiased", lexend.variable, figtree.variable, jetbrainsMono.variable, "font-sans", geist.variable)}
    >
      <body style={{ fontFamily: "var(--font-body), sans-serif" }}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--on-primary)] focus:shadow-md"
        >
          Skip to content
        </a>
        <QueryProvider>
          <AppProvider>
            {children}
          </AppProvider>
        </QueryProvider>
        <Toaster
          position="top-right"
          richColors
          closeButton
          expand
          visibleToasts={VISIBLE_TOASTS}
          duration={TOAST_DURATION_MS}
          toastOptions={{
            className: "chatcrm-toast",
          }}
        />
      </body>
    </html>
  );
}
