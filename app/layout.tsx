import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { Geist, Geist_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { SpeedInsights } from "@vercel/speed-insights/next";
import {
  directionOf,
  isPortalLocale,
  LOCALE_COOKIE,
  type PortalLocale,
} from "@/lib/i18n/config";
import { LocaleProvider } from "@/lib/i18n/locale-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Geist has no Arabic glyphs. This font is the Arabic face in globals.css;
// the browser picks it per glyph, so English keeps Geist.
const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "Admin Portal",
  description: "System administration: tenants, access, finance, and settings",
};

// Applied before first paint. The server now renders the cookie locale, so
// this script only matters for legacy clients whose choice sits in
// localStorage but has not yet been mirrored into the cookie.
const localeScript = `try{var d=document.documentElement,p;try{var m=document.cookie.match(/(?:^|; )${LOCALE_COOKIE}=(en|ar)/);p=m?m[1]:null;}catch(e){}if(p!=="ar"&&p!=="en"){try{var s=localStorage.getItem("${LOCALE_COOKIE}");if(s==="ar"||s==="en")p=s;}catch(e){}}if(p!=="ar"&&p!=="en"){try{var l=localStorage.getItem("tr_locale");if(l==="ar"||l==="en")p=l;}catch(e){}}if(p!=="ar"&&p!=="en"){p=navigator.language&&navigator.language.indexOf("ar")===0?"ar":"en";}d.lang=p;d.dir=p==="ar"?"rtl":"ltr";}catch(e){}`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const raw = jar.get(LOCALE_COOKIE)?.value;
  const locale: PortalLocale = isPortalLocale(raw) ? raw : "en";

  return (
    <html
      lang={locale}
      dir={directionOf(locale)}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${ibmPlexSansArabic.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: localeScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <LocaleProvider initialLocale={locale}>{children}</LocaleProvider>
        <SpeedInsights />
      </body>
    </html>
  );
}
