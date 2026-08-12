import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NovaLink Analytics",
  description: "A premium realtime dashboard engine for operational datasets"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark">
      <body>{children}</body>
    </html>
  );
}
