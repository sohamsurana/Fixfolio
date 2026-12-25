import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { termsAndConditions } from "@/content/legal";

export const metadata: Metadata = { title: termsAndConditions.title, description: termsAndConditions.intro };

export default function TermsPage() {
  return <LegalPage document={termsAndConditions} />;
}
