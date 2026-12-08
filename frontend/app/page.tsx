import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

export const metadata: Metadata = {
  title: "OpsCopilot AI | AI Business Operations Automation Suite",
  description:
    "Discover how OpsCopilot AI streamlines Sales lead qualification, Gmail follow-ups and reply analysis, Finance AP reviews, and Customer Support triage with human-in-the-loop control.",
};

export default function HomePage() {
  return <LandingPage />;
}
