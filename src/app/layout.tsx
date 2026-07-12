import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

// The monument's display face — the same file the 3D scene renders its arch
// title and holo screen with, so 2D chrome and 3D text share one voice.
const josefin = localFont({
  src: "../../public/fonts/josefin-sans-300.woff",
  weight: "300",
  variable: "--font-josefin",
});

export const metadata: Metadata = {
  title: "Chess & Chese — Play Anywhere",
  description:
    "A lightweight, mobile-first online chess platform for cross-border play.",
};

export const viewport: Viewport = {
  themeColor: "#101638",
  width: "device-width",
  initialScale: 1,
  // Prevent accidental pinch-zoom while tapping pieces on the mobile board.
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${josefin.variable} dark`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
