import { BadgeCheck, ChevronDown, Clock, PenLine } from "lucide-react";
import Link from "next/link";
import { FeatureList } from "@/components/marketing/feature-list";
import { LedgerDemo } from "@/components/marketing/ledger-demo";
import { PricingPlans } from "@/components/marketing/pricing-plans";
import { Section, SectionTitle } from "@/components/marketing/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { categories } from "@/config/categories";
import { getMessages } from "@/i18n";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const textLink = "font-medium text-brand underline decoration-brand/30 underline-offset-4 transition-colors hover:decoration-brand";

export default function HomePage() {
  const { home: t, how, common, pricing } = getMessages();
  const entryStatus = {
    own: { label: t.history.ownLabel, icon: PenLine, tone: "neutral" },
    verified: { label: t.history.verifiedLabel, icon: BadgeCheck, tone: "success" },
    pending: { label: t.history.pendingLabel, icon: Clock, tone: "warning" },
  } as const;

  return (
    <>
      <section className="border-b bg-card">
        <div className="mx-auto max-w-6xl px-5 pb-14 pt-12 sm:px-8 sm:pb-20 sm:pt-20">
          <h1 className="whitespace-pre-line text-balance text-[2rem] font-semibold leading-[1.1] tracking-[-0.035em] text-primary sm:text-6xl sm:leading-[1.08] lg:text-7xl">{t.headline}</h1>
          <div className="mt-6 flex flex-col gap-6 sm:mt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-14">
            <p className="max-w-lg text-lg leading-relaxed text-slate-600">{t.subheadline}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg"><Link href="/register">{common.getStarted}</Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/how-it-works">{t.secondaryCta}</Link></Button>
            </div>
          </div>
          <div className="mt-10 sm:mt-14">
            <LedgerDemo t={t.ledger} exampleLabel={common.exampleData} />
          </div>
        </div>
      </section>

      <Section>
        <SectionTitle>{t.problem.title}</SectionTitle>
        <p className="mt-4 max-w-xl text-lg text-slate-600">{t.problem.body}</p>
        <div className="mt-10 border-t border-slate-300">
          {t.problem.rows.map((row) => (
            <div key={row.item} className="grid gap-x-10 gap-y-3 border-b border-slate-300 py-6 md:grid-cols-[1fr_1.5fr_1.5fr]">
              <h3 className="text-xl font-semibold">{row.item}</h3>
              <p className="text-slate-600"><span className="block text-sm text-muted-foreground">{t.problem.now}</span>{row.now}</p>
              <p><span className="block text-sm text-brand">{t.problem.withFixfolio}</span>{row.then}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section className="border-y bg-card">
        <SectionTitle>{t.how.title}</SectionTitle>
        <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {how.steps.map((step, index) => (
            <li key={step.title} className="border-t-2 border-primary pt-4">
              <span className="text-2xl font-semibold tabular-nums text-brand">{index + 1}</span>
              <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
              <p className="mt-1.5 leading-relaxed text-slate-600">{step.body}</p>
            </li>
          ))}
        </ol>
        <Link href="/how-it-works" className={cn(textLink, "mt-8 inline-block py-2")}>{t.how.more}</Link>
      </Section>

      <Section>
        <SectionTitle>{t.features.title}</SectionTitle>
        <div className="mt-10"><FeatureList only={["assets", "warranties", "serviceHistory", "reminders"]} /></div>
        <Link href="/features" className={cn(textLink, "mt-6 inline-block py-2")}>{t.features.more}</Link>
      </Section>

      <Section className="border-y bg-card">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <div>
            <SectionTitle>{t.categories.title}</SectionTitle>
            <p className="mt-4 text-lg text-slate-600">{t.categories.body}</p>
          </div>
          <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
            {categories.map(({ slug, name, icon: Icon }) => (
              <li key={slug} className="flex items-center gap-3 border-b py-4 text-[0.9375rem]">
                <Icon className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
                {name}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
          <div>
            <SectionTitle>{t.history.title}</SectionTitle>
            <p className="mt-4 text-lg leading-relaxed text-slate-600">{t.history.body}</p>
          </div>
          <div>
            <ol className="ml-1.5 border-l-2 border-slate-300">
              {t.history.entries.map((entry) => {
                const status = entryStatus[entry.status as keyof typeof entryStatus];
                return (
                  <li key={entry.date} className="relative pb-9 pl-7 last:pb-0">
                    <span aria-hidden className={cn("absolute -left-[7px] top-1.5 size-3 rounded-full border-2 border-background", entry.status === "pending" ? "bg-warning" : entry.status === "verified" ? "bg-success" : "bg-slate-500")} />
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm tabular-nums text-muted-foreground">
                      <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                      <span className="text-base font-medium text-foreground">{formatINR(entry.amount)}</span>
                    </div>
                    <h3 className="mt-0.5 text-lg font-semibold">{entry.title}</h3>
                    <p className="mb-2 text-slate-600">{entry.by}</p>
                    <Badge tone={status.tone}><status.icon aria-hidden />{status.label}</Badge>
                  </li>
                );
              })}
            </ol>
            <p className="mt-6 text-xs text-muted-foreground">{common.exampleData}</p>
          </div>
        </div>
      </Section>

      <Section className="border-y bg-card">
        <SectionTitle>{t.scan.title}</SectionTitle>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{t.scan.body}</p>
        <div className="mt-10 grid items-center gap-8 rounded-xl bg-primary p-5 sm:p-10 md:grid-cols-[1fr_1.4fr] lg:gap-14">
          <div className="mx-auto w-full max-w-72 -rotate-2 bg-[#fffef8] px-5 py-6 text-sm tabular-nums text-slate-800 shadow-[0_16px_32px_-12px_rgb(0_0_0/0.5)]">
            <p className="text-center font-semibold">{t.scan.billShop}</p>
            <p className="mt-0.5 text-center text-slate-600">{t.scan.billTitle}</p>
            <div className="mt-4 flex justify-between gap-3 border-y border-dashed border-slate-400 py-2 text-xs">
              <span>{t.scan.billNumber}</span><span>{t.scan.billDate}</span>
            </div>
            <dl className="mt-3 space-y-1.5">
              {t.scan.billLines.map((line) => (
                <div key={line.label} className="flex justify-between gap-3 last:border-t last:border-dashed last:border-slate-400 last:pt-2 last:font-semibold">
                  <dt>{line.label}</dt><dd>{line.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="rounded-lg bg-card p-5 sm:p-6">
            <h3 className="text-lg font-semibold">{t.scan.formTitle}</h3>
            <dl className="mt-3 divide-y text-[0.9375rem]">
              {t.scan.fields.map((field) => (
                <div key={field.label} className="grid grid-cols-[7.5rem_1fr] items-baseline gap-3 py-2.5">
                  <dt className="text-sm text-muted-foreground">{field.label}</dt>
                  <dd className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 tabular-nums">
                    <span className={cn(field.state === "missing" && "text-muted-foreground")}>{field.value}</span>
                    {field.state === "check" && <Badge tone="warning">{t.scan.check}</Badge>}
                    {field.state === "missing" && <Badge>{t.scan.missing}</Badge>}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">{common.exampleData}</p>
          </div>
        </div>
      </Section>

      <Section>
        <SectionTitle>{t.benefits.title}</SectionTitle>
        <div className="mt-10 grid gap-x-16 gap-y-10 md:grid-cols-2">
          {t.benefits.items.map((item) => (
            <div key={item.when}>
              <h3 className="text-2xl font-semibold leading-snug text-primary">{item.when}</h3>
              <p className="mt-2 max-w-md text-lg leading-relaxed text-slate-600">{item.then}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section className="border-y bg-card" id="pricing">
        <SectionTitle>{t.pricing.title}</SectionTitle>
        <p className="mb-10 mt-4 max-w-2xl text-lg text-slate-600">{pricing.intro}</p>
        <PricingPlans />
      </Section>

      <Section>
        <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <SectionTitle>{t.faq.title}</SectionTitle>
          <div className="border-t border-slate-300">
            {t.faq.items.map((item) => (
              <details key={item.q} className="group border-b border-slate-300">
                <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-open:rotate-180" aria-hidden />
                </summary>
                <p className="max-w-prose pb-6 leading-relaxed text-slate-600">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-16 sm:px-8 sm:py-20 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl">{t.final.title}</h2>
            <p className="mt-3 text-lg text-blue-100">{t.final.body}</p>
          </div>
          <Button asChild size="lg" variant="inverse"><Link href="/register">{common.getStarted}</Link></Button>
        </div>
      </section>
    </>
  );
}
