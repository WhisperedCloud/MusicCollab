import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import PlayerBar from "@/components/PlayerBar";
import { AuthProvider } from "@/lib/context/AuthContext";

// A serif for headlines, a plain sans for reading, and a mono for the labels on a track sheet
const head = Source_Serif_4({ variable: "--font-head", subsets: ["latin"] });
const text = IBM_Plex_Sans({ variable: "--font-text", subsets: ["latin"], weight: ["400", "500", "600"] });
const label = IBM_Plex_Mono({ variable: "--font-label", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "CollabMusic: find the musician your song is missing",
  description: "An online community and studio for musicians. Post your unfinished song, choose who plays the missing part, and record it together from home.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${head.variable} ${text.variable} ${label.variable}`}>
      <body className="min-h-dvh flex flex-col">
        <a href="#content" className="btn sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">Skip to content</a>
        <AuthProvider>
          {children}
          <PlayerBar />
        </AuthProvider>
      </body>
    </html>
  );
}
