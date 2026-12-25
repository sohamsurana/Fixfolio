import type { Metadata } from "next";
import { PricingPlans } from "@/components/marketing/pricing-plans";
import { PageIntro, Section, SectionTitle } from "@/components/marketing/section";
import { getMessages } from "@/i18n";

const { pricing: t } = getMessages();
export const metadata: Metadata = { title: t.title, description: t.intro };

export default function PricingPage() {
  return (
    <>
      <PageIntro title={t.title}>{t.intro}</PageIntro>
      <div className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <h2 className="sr-only">{t.more}</h2>
        <PricingPlans />
      </div>
      <Section className="border-t bg-card">
        <SectionTitle>{t.paymentsTitle}</SectionTitle>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{t.paymentsBody}</p>
      </Section>
    </>
  );
}
