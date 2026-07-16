import type { Metadata, Viewport } from "next";
import { Nunito, Cairo } from "next/font/google";
import "./globals.css";
import ClientLayout from "@/components/ClientLayout";
import { LanguageProvider } from "@/context/LanguageContext";

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL 
  || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://mikman.net");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "MIKMAN",
  description: "MikroTik Hotspot Voucher Management System",
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.ico",
    apple: "/icon-192.png",
  },
  openGraph: {
    title: "MIKMAN",
    description: "MikroTik Hotspot Voucher Management System",
    url: appUrl,
    siteName: "MIKMAN",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "MIKMAN Logo",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "MIKMAN",
    description: "MikroTik Hotspot Voucher Management System",
    images: ["/icon-512.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${nunito.variable} ${cairo.variable} min-h-full flex flex-col`}>
        <LanguageProvider>
          <ClientLayout>{children}</ClientLayout>
        </LanguageProvider>
      </body>
    </html>
  );
}

