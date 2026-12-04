import type { Metadata, Viewport } from "next";
import { ViewTransition } from "react";
import { Newsreader, Inter_Tight, JetBrains_Mono } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { Starfield } from "@/components/layout/Starfield";
import { ProgressHydrator } from "@/lib/store/progress";
import { IntroGate, introHeadScript } from "@/components/intro/IntroGate";

const serif = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  axes: ["opsz"],
  style: ["normal", "italic"],
  display: "swap",
});

const sans = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Bhautiki · Physics you can move", template: "%s · Bhautiki" },
  description:
    "CBSE Class 11 and 12 physics, chapter by chapter, taught through 3D scenes and simulations computed from the real formulas.",
};

export const viewport: Viewport = { themeColor: "#12151c", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${serif.variable} ${sans.variable} ${mono.variable} antialiased`}
    >
      <head>
        {/* Decide before the first paint whether the intro shows (see IntroGate) */}
        <script dangerouslySetInnerHTML={{ __html: introHeadScript }} />
      </head>
      <body className="min-h-svh text-fg">
        <IntroGate />
        <a
          href="#main"
          className="label-caps sr-only fixed top-2 left-2 z-[70] bg-fg px-4 py-2 text-bg focus:not-sr-only"
        >
          Skip to content
        </a>
        <SmoothScroll />
        <ProgressHydrator />
        <SiteHeader />
        <Starfield />
        <main id="main">
          {/* Route changes cross-fade (styles in globals.css, off with reduced motion) */}
          <ViewTransition name="page">{children}</ViewTransition>
        </main>
        <SiteFooter />
        <div className="grain" aria-hidden />
      </body>
    </html>
  );
}
