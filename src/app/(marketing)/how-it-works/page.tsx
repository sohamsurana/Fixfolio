import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, Section, SectionTitle } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";

const { how: t, common } = getMessages();
export const metadata: Metadata = { title: t.title, description: t.intro };

export default function HowItWorksPage() {
  return (
    <>
      <PageIntro title={t.title}>{t.intro}</PageIntro>
      <div className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <ol className="border-t border-slate-300">
          {t.steps.map((step, index) => (
            <li key={step.title} className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-b border-slate-300 py-7 md:grid-cols-[5rem_1fr_1.5fr] md:items-baseline">
              <span className="text-3xl font-semibold tabular-nums text-brand">{index + 1}</span>
              <h2 className="text-2xl font-semibold">{step.title}</h2>
              <p className="col-start-2 mt-2 max-w-prose text-lg leading-relaxed text-slate-600 md:col-start-3 md:mt-0">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
      <Section className="border-t bg-card">
        <SectionTitle>{t.ownershipTitle}</SectionTitle>
        <p className="mb-8 mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{t.ownershipBody}</p>
        <Button asChild size="lg"><Link href="/register">{common.getStarted}</Link></Button>
      </Section>
    </>
  );
}
