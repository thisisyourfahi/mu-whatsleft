import type { Metadata, Viewport } from "next";
import { Courier_Prime } from "next/font/google";
import "./globals.css";

// Site-wide typewriter font. Self-hosted by Next.js, so it looks the same on
// every device (Android has no Courier) and no request goes to Google.
const courierPrime = Courier_Prime({
  weight: ["400", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-courier-prime",
});

export const metadata: Metadata = {
  title: "MU What's Left",
  description:
    "Everything your batch still has due, on one pinboard, with live countdowns.",
};

export const viewport: Viewport = {
  themeColor: "#b5824f", // cork, for the mobile browser bar
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${courierPrime.variable} h-full antialiased`}>
      <body className="cork min-h-full flex flex-col">{children}</body>
    </html>
  );
}
