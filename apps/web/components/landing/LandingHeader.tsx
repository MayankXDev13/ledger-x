"use client";

import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { LOGIN_ROUTE } from "@/lib/auth-redirect";

const NAV_LINKS = [
  { href: "#khata", label: "Khata" },
  { href: "#collection", label: "UPI Collection" },
  { href: "#statements", label: "A4 Statements" },
  { href: "#portability", label: "Portability" },
] as const;

interface LandingHeaderProps {
  surfaceTheme: "light" | "dark";
  onToggleTheme: () => void;
}

export function LandingHeader({
  surfaceTheme,
  onToggleTheme,
}: LandingHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <BrandLogo size={28} className="shrink-0" />
            <span className="text-lg font-bold tracking-tight text-foreground">
              Ledger<span className="text-brand-text">-X</span>
            </span>
          </Link>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              surfaceTheme === "light"
                ? "Switch to dark theme"
                : "Switch to light theme"
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {surfaceTheme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <Link
            href={LOGIN_ROUTE}
            className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}
