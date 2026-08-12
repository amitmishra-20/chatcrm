import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white focus:shadow-md"
        >
          Skip to content
        </a>
        {children}
        <Toaster
          position="top-right"
          richColors
          closeButton
          expand
          visibleToasts={5}
          duration={3500}
          toastOptions={{
            className: "chatcrm-toast",
          }}
        />
      </body>
    </html>
  );
}
