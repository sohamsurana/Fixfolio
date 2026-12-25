import type { LegalDocument } from "@/content/legal";
import { formatDate } from "@/lib/format";
import { PageIntro } from "./section";

export function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <>
      <PageIntro title={document.title}>{document.intro}</PageIntro>
      <article className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <p className="text-sm text-muted-foreground">Last updated {formatDate(document.updated)}</p>
        {document.sections.map((section) => (
          <section key={section.title} className="mt-9 max-w-2xl">
            <h2 className="text-xl font-semibold">{section.title}</h2>
            {section.body.map((paragraph) => <p key={paragraph} className="mt-3 leading-relaxed text-slate-700">{paragraph}</p>)}
            {section.list && (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-700 marker:text-slate-400">
                {section.list.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </section>
        ))}
      </article>
    </>
  );
}
