import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Providers } from "@/components/providers";
import { ThemeToggle } from "@/components/theme-toggle";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Healthcare Workforce Platform",
    template: "%s | Healthcare Workforce Platform",
  },
  description:
    "Healthcare workforce operating system by Blue Orbit Innovation Labs — publish open shifts, get them filled fast.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased">
        <Providers>
          <div className="flex min-h-screen flex-col">
            <header className="border-b">
              <div className="container flex h-14 items-center justify-between">
                <Link href="/" className="text-sm font-semibold tracking-tight">
                  Healthcare Workforce Platform
                </Link>
                <nav className="flex items-center gap-2" aria-label="Primary">
                  <Link
                    href="/health"
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    System status
                  </Link>
                  <ThemeToggle />
                </nav>
              </div>
            </header>
            <main className="flex-1">{children}</main>
            <footer className="border-t py-6">
              <div className="container text-center text-sm text-muted-foreground">
                Blue Orbit Innovation Labs
              </div>
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
