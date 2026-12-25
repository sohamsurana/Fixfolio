import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { privacyPolicy } from "@/content/legal";

export const metadata: Metadata = { title: privacyPolicy.title, description: privacyPolicy.intro };

export default function PrivacyPage() {
  return <LegalPage document={privacyPolicy} />;
}
