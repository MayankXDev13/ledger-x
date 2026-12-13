"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Download } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { LANDING_ROUTE } from "@/lib/routes";
import { LOGIN_ROUTE } from "@/lib/auth-redirect";
import { BrandLogo } from "@/components/BrandLogo";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { AgingTapeHero } from "@/components/landing/AgingTapeHero";
import { StatementsOfflineSection } from "@/components/landing/StatementsOfflineSection";
import { AnalyticsPortabilitySection } from "@/components/landing/AnalyticsPortabilitySection";
import {
  ANDROID_RELEASES_URL,
  INITIAL_SAMPLE_CUSTOMERS,
  type SampleCustomer,
} from "@/components/landing/sample-data";

export function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { setTheme } = useTheme();

  // Default public `/` surface to warm Bahi paper daylight so visitors see
  // crisp ledger paper, linen-to-crimson aging, and a seamless UPI QR slip;
  // visitors can toggle freely to OLED dark mode from the header.
  const [surfaceTheme, setSurfaceTheme] = useState<"light" | "dark">("light");

  const [customers, setCustomers] = useState<SampleCustomer[]>(() =>
    INITIAL_SAMPLE_CUSTOMERS.map((c) => ({ ...c })),
  );
  const [selectedId, setSelectedId] = useState<string>(
    INITIAL_SAMPLE_CUSTOMERS[0].id,
  );
  const [isModified, setIsModified] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (!loading && user) {
      router.replace(LANDING_ROUTE);
    }
  }, [user, loading, router]);

  const handleToggleTheme = () => {
    const next = surfaceTheme === "light" ? "dark" : "light";
    setSurfaceTheme(next);
    setTheme(next);
    setAnnouncement(
      next === "dark" ? "Switched to dark theme." : "Switched to light theme.",
    );
  };

  const handleRecordSamplePayment = (id: string) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id !== id || c.balance <= 0) return c;
        const paid = Math.min(1000, c.balance);
        const nextBalance = c.balance - paid;
        setAnnouncement(
          `Recorded sample payment of ₹${paid.toLocaleString("en-IN")} via UPI for ${c.name}. Remaining balance ₹${nextBalance.toLocaleString("en-IN")}.`,
        );
        return {
          ...c,
          balance: nextBalance,
          activityType: "payment",
          latestAmount: paid,
          latestNote: "Paid via UPI",
          method: "UPI",
        };
      }),
    );
    setIsModified(true);
  };

  const handleAddSampleCredit = (id: string) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const nextBalance = c.balance + 1000;
        setAnnouncement(
          `Added sample credit of ₹1,000 for ${c.name}. Updated balance ₹${nextBalance.toLocaleString("en-IN")}.`,
        );
        return {
          ...c,
          balance: nextBalance,
          activityType: "credit",
          latestAmount: 1000,
          latestNote: "Credit given",
        };
      }),
    );
    setIsModified(true);
  };

  const handleResetSample = () => {
    setCustomers(INITIAL_SAMPLE_CUSTOMERS.map((c) => ({ ...c })));
    setSelectedId(INITIAL_SAMPLE_CUSTOMERS[0].id);
    setIsModified(false);
    setAnnouncement("Sample khata reset to ₹48,650.");
  };

  return (
    <div
      className={`min-h-screen bg-background text-foreground flex flex-col ${
        surfaceTheme === "light" ? "landing-light" : ""
      }`}
    >
      <LandingHeader
        surfaceTheme={surfaceTheme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1">
        <AgingTapeHero
          customers={customers}
          selectedId={selectedId}
          onSelectCustomer={setSelectedId}
          onRecordSamplePayment={handleRecordSamplePayment}
          onAddSampleCredit={handleAddSampleCredit}
          onResetSample={handleResetSample}
          isModified={isModified}
          announcement={announcement}
          onAnnounce={setAnnouncement}
        />

        <StatementsOfflineSection />
        <AnalyticsPortabilitySection />

        {/* Closing Call to Action */}
        <section
          aria-labelledby="closing-heading"
          className="border-b border-border bg-muted/40"
        >
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:px-8 lg:py-14">
            <div>
              <h2
                id="closing-heading"
                className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
              >
                Open your shop khata with your Google account.
              </h2>
              <p className="mt-2 text-base text-muted-foreground">
                Built for the counter, not the boardroom. Start with sample rows
                or add your first customer right away.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={LOGIN_ROUTE}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors duration-150 hover:bg-brand-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Continue with Google
              </Link>

              <a
                href={ANDROID_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Download
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                Download Android APK
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-background">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={24} className="shrink-0" />
            <span className="text-sm font-bold text-foreground">
              Ledger<span className="text-brand-text">-X</span>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>Daily khata for small shops</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span>
              Sample figures shown above are synthetic demonstration data.
            </span>
            <Link
              href={LOGIN_ROUTE}
              className="inline-flex min-h-11 items-center font-medium text-foreground hover:underline"
            >
              Sign in
            </Link>
            <a
              href={ANDROID_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-medium text-foreground hover:underline"
            >
              Android APK
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
