"use client";

import { Copy, MessageCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "./button";
import { Input } from "./input";

/** Shows a private link that can only be seen once, with ways to send it. Replaces the form that made it. */
export function ShareLink({ title, body, link, message, labels, children }: {
  title: string;
  body: string;
  link: string;
  /** What WhatsApp starts with. It already contains the link. */
  message: string;
  labels: { link: string; copy: string; copied: string; copyFailed: string; whatsapp: string; once: string };
  children: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  // The form has gone, so take screen readers to what replaced it.
  useEffect(() => heading.current?.focus(), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(labels.copied);
    } catch {
      toast.error(labels.copyFailed);
    }
  }

  return (
    <section className="max-w-xl rounded-xl border bg-card p-5 sm:p-8">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none [overflow-wrap:anywhere]">{title}</h2>
      <p className="mt-2 leading-relaxed text-slate-600 [overflow-wrap:anywhere]">{body}</p>
      <Input readOnly aria-label={labels.link} value={link} onFocus={(event) => event.target.select()} className="mt-5 bg-muted" />
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <Button asChild size="lg">
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><MessageCircle aria-hidden />{labels.whatsapp}</a>
        </Button>
        <Button size="lg" variant="outline" onClick={copy}><Copy aria-hidden />{labels.copy}</Button>
      </div>
      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{labels.once}</p>
      <div className="-ml-4 mt-2 flex flex-wrap">{children}</div>
    </section>
  );
}
