import type { Metadata, Viewport } from "next";
import { Courier_Prime } from "next/font/google";
import { env } from "@/lib/env";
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
  // Chats need the full address of a preview picture. Without the setting,
  // Next.js uses its own guess rather than the site failing to load.
  metadataBase: process.env.BETTER_AUTH_URL ? new URL(env("BETTER_AUTH_URL")) : undefined,
  title: "MU What's Left",
  description:
    "Everything your batch still has due, on one pinboard, with live countdowns.",
  // Boards are for people who have the link, so search engines are asked to
  // leave them out. Only the homepage says otherwise.
  robots: { index: false },
};

export const viewport: Viewport = {
  themeColor: "#b5824f", // cork, for the mobile browser bar
  // An open keyboard shrinks the page instead of covering the task form.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${courierPrime.variable} h-full antialiased`}>
      <body className="cork min-h-full flex flex-col">{children}</body>
    </html>
  );
}
