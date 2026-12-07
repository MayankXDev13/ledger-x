import type { Metadata } from "next";
import { JetBrains_Mono, Mukta } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AppearanceProvider } from "@/components/providers/AppearanceProvider";
import { Toaster } from "@/components/ui/sonner";
import { APPEARANCE_BOOT_SCRIPT } from "@/lib/appearance";

// Mukta covers Devanagari customer names and matches the mobile UI family.
const mukta = Mukta({
  subsets: ["latin", "devanagari"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Ledger-X — Financial Ledger",
  description:
    "Manage your customers, transactions, and financial data with Ledger-X.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        jetbrainsMono.variable,
        mukta.variable,
        "font-sans",
      )}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: APPEARANCE_BOOT_SCRIPT }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <AppearanceProvider>
            <QueryProvider>
              <AuthProvider>
                <TooltipProvider>{children}</TooltipProvider>
                <Toaster position="top-right" richColors />
              </AuthProvider>
            </QueryProvider>
          </AppearanceProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
