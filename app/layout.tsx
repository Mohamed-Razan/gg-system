import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Street Fit & Chocofy",
  description: "Chocolate & textile import and wholesale investment manager",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#38241a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
