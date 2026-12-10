import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Space_Grotesk, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/providers";
import { Chrome } from "@/ui/Chrome";

// titles + sub titles + hero + numbers (the old variable names are kept so existing components pick them up)
const bricolage = Bricolage_Grotesque({ variable: "--font-fredoka", subsets: ["latin"] });
const grotesk = Space_Grotesk({ variable: "--font-nunito", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });
const mono = JetBrains_Mono({ variable: "--font-num", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Find Your Santa — a confidential gift-loop game on Zama FHEVM",
  description: "A snow-globe village where every parcel visits every door, and only one door can open it.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#141B3C" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${grotesk.variable} ${serif.variable} ${mono.variable}`}>
      <body>
        <Providers><Chrome>{children}</Chrome></Providers>
      </body>
    </html>
  );
}
