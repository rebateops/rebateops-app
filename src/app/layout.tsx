import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
});

const body = Space_Grotesk({
  variable: "--font-body",
  subsets: ["latin"],
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: {
    default: "RebateOps | Cleaner rebate packets and clearer office follow-up",
    template: "%s | RebateOps",
  },
  description:
    "RebateOps helps northern Illinois HVAC contractors prepare cleaner rebate packets, chase missing documents faster, and keep the next office action clear.",
  openGraph: {
    title: "RebateOps | Cleaner rebate packets and clearer office follow-up",
    description:
      "Paperwork support for northern Illinois HVAC contractors preparing cleaner packets, chasing missing items, and keeping the next office action clear.",
    siteName: "RebateOps",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "RebateOps | Cleaner rebate packets and clearer office follow-up",
    description:
      "Prepare cleaner rebate packets, chase missing documents, and keep the next office action clear for Illinois HVAC contractors.",
  },
};

const rootClassName = `${display.variable} ${body.variable} ${mono.variable} h-full`;

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#f6efe4",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={rootClassName}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
