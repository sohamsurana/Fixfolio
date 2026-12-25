import type { Metadata } from "next";
import { PageIntro } from "@/components/marketing/section";
import { getMessages } from "@/i18n";
import { ContactForm } from "./contact-form";

const { contact: t } = getMessages();
export const metadata: Metadata = { title: t.title, description: t.intro };

export default function ContactPage() {
  return (
    <>
      <PageIntro title={t.title}>{t.intro}</PageIntro>
      <div className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <div className="max-w-xl"><ContactForm t={t} /></div>
      </div>
    </>
  );
}
