"use client";

import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";

const { errors: t } = getMessages();

/** Keeps the navigation on screen when one page fails to load. */
export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="max-w-md py-8">
      <h1 className="text-2xl font-semibold">{t.title}</h1>
      <p className="mb-6 mt-2 leading-relaxed text-slate-600">{t.body}</p>
      <Button onClick={() => retry()}>{t.retry}</Button>
    </div>
  );
}
