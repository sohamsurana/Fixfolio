import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";

const { errors: t } = getMessages();
export const metadata: Metadata = { title: t.notFoundTitle };

export default function NotFound() {
  return (
    <main id="main" className="mx-auto w-full max-w-md flex-1 px-5 py-16 sm:py-24">
      <Logo />
      <h1 className="mt-10 text-3xl font-semibold">{t.notFoundTitle}</h1>
      <p className="mb-6 mt-3 leading-relaxed text-slate-600">{t.notFoundBody}</p>
      <Button asChild><Link href="/">{t.goHome}</Link></Button>
    </main>
  );
}
