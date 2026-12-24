import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CleanBotWidget } from "@/components/CleanBotWidget";

export const metadata: Metadata = {
  title: "KARACHI CLEAN HUB — AI Smart Waste Management Platform",
  description:
    "AI-powered smart city waste management platform for Karachi using Google Gemini Vision & Language AI, citizen reporting, recycling guidance, and human-reviewed municipal insights.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Nastaliq+Urdu:wght@400;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col font-sans">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
        <CleanBotWidget />
      </body>
    </html>
  );
}
