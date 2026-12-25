"use client";

import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";

const { errors: t } = getMessages();

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="mx-auto w-full max-w-md flex-1 px-5 py-24">
      <h1 className="text-3xl font-semibold">{t.title}</h1>
      <p className="mb-6 mt-3 leading-relaxed text-slate-600">{t.body}</p>
      <Button onClick={reset}>{t.retry}</Button>
    </main>
  );
}
