import type { Metadata } from "next";
import { PageIntro, Section, SectionTitle } from "@/components/marketing/section";
import { getMessages } from "@/i18n";

const { about: t } = getMessages();
export const metadata: Metadata = { title: t.title, description: t.paragraphs[1] };

export default function AboutPage() {
  return (
    <>
      <PageIntro title={t.title} />
      <div className="mx-auto max-w-6xl space-y-5 px-5 pb-20 text-lg leading-relaxed text-slate-700 sm:px-8">
        {t.paragraphs.map((paragraph) => <p key={paragraph} className="max-w-2xl">{paragraph}</p>)}
      </div>
      <Section className="border-t bg-card">
        <SectionTitle>{t.principlesTitle}</SectionTitle>
        <dl className="mt-8 border-t border-slate-300">
          {t.principles.map((principle) => (
            <div key={principle.title} className="grid gap-1 border-b border-slate-300 py-5 md:grid-cols-[2fr_3fr] md:gap-10">
              <dt className="text-lg font-semibold">{principle.title}</dt>
              <dd className="text-slate-600">{principle.body}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}
