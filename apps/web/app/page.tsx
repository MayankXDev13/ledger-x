import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "Ledger-X — Digital khata for small shops",
  description:
    "Single-book credit tracking across Android and web: record credits and payments, collect via UPI QR with FIFO aging, print A4 customer statements, and export anytime.",
};

export default function RootPage() {
  return <LandingPage />;
}
