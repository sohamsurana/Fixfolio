import type { Metadata } from "next";
import { FeatureList } from "@/components/marketing/feature-list";
import { PageIntro, Section, SectionTitle } from "@/components/marketing/section";
import { getMessages } from "@/i18n";

const { features: t } = getMessages();
export const metadata: Metadata = { title: t.title, description: t.intro };

export default function FeaturesPage() {
  return (
    <>
      <PageIntro title={t.title}>{t.intro}</PageIntro>
      <div className="mx-auto max-w-6xl px-5 pb-20 sm:px-8"><FeatureList showStatus /></div>
      <Section className="border-t bg-card">
        <SectionTitle>{t.privacyTitle}</SectionTitle>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{t.privacyBody}</p>
      </Section>
    </>
  );
}
