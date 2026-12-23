import type { Metadata, Viewport } from "next";
import { Overpass } from "next/font/google";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { Kit } from "@/kit";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { Frame } from "./frame";
import { LanguageRuntime } from "./language";
import { pages, product } from "./product";
import "./base.css";

const overpass = Overpass({ subsets: ["latin"], display: "swap", variable: "--font-overpass" });
const card = { url: "/social/en.png", width: 1200, height: 630, alt: product.headline };

export const metadata: Metadata = {
  metadataBase: new URL(product.url),
  title: { default: `${product.headline} | ${product.name}`, template: `%s | ${product.name}` },
  description: product.about,
  applicationName: product.name,
  alternates: { canonical: "/" },
  openGraph: { title: product.name, description: product.headline, url: product.url, siteName: product.name, type: "website", images: [card] },
  twitter: { card: "summary_large_image", images: [card] },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef3fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1430" },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={overpass.variable} suppressHydrationWarning>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <ThemeProvider attribute="class" defaultTheme="system" disableTransitionOnChange>
          <Frame>{children}</Frame>
          <Kit app={product.id} pages={[{ href: "/", title: "Home" }, ...pages, { href: "/privacy/", title: "Privacy" }]} />
        </ThemeProvider>
        <LanguageRuntime />
      </body>
    </html>
  );
}
