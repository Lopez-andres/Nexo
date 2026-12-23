import type { Metadata } from "next";
import { IBM_Plex_Mono, Manrope, Quicksand } from "next/font/google";
import type { ReactNode } from "react";

import { AppShell } from "./_components/app-shell";
import "./globals.css";

const display = Quicksand({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display" });
const body = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });
const code = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-code" });

export const metadata: Metadata = {
  title: "Nexo",
  description: "Diseña, refina y reutiliza instrucciones para sistemas de inteligencia artificial.",
};

/** Aplica el tema guardado antes de pintar, para no mostrar un destello del otro tema. */
const THEME_SCRIPT = `try{var t=localStorage.getItem("nexo-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="es" className={`${display.variable} ${body.variable} ${code.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
