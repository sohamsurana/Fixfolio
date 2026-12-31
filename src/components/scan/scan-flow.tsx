"use client";

import { Camera, FileUp, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { fill, type Messages } from "@/i18n";
import type { AssetName, Category } from "@/lib/assets/data";
import { checkBill, shrinkBill, type FileProblem } from "@/lib/assets/upload";
import { extractBill } from "@/lib/scan/extract";
import { readBill, ScanError, type ScannedBill, type ScanProblem, type ScanProgress } from "@/lib/scan/read-file";
import type { BillReading } from "@/lib/scan/types";
import { cn } from "@/lib/utils";
import { ScanReview } from "./scan-review";

export type ScanLabels = Pick<Messages["app"], "scan" | "form" | "problems" | "common" | "units" | "documents">;

type Step =
  | { name: "choose"; problem?: FileProblem }
  | { name: "reading"; file: File; progress: ScanProgress }
  | { name: "failed"; file: File; problem: ScanProblem }
  | { name: "review"; file: File; scanned: ScannedBill; bill: BillReading };

const releasePictures = (scanned: ScannedBill) => scanned.pages.forEach((page) => URL.revokeObjectURL(page.image));

export function ScanFlow({ t, categories, assets, householdId, today, aiReady }: {
  t: ScanLabels; categories: Category[]; assets: AssetName[]; householdId: string; today: string; aiReady: boolean;
}) {
  const [step, setStep] = useState<Step>({ name: "choose" });
  const running = useRef<AbortController | null>(null);
  const pictures = useRef<ScannedBill | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const s = t.scan;

  useEffect(() => () => {
    running.current?.abort();
    if (pictures.current) releasePictures(pictures.current);
  }, []);

  // The page changes completely between steps, so screen readers and the keyboard follow.
  useEffect(() => {
    if (step.name === "review" || step.name === "failed") {
      window.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    }
  }, [step.name]);

  async function start(file: File, turns?: number) {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setStep({ name: "reading", file, progress: { stage: "opening", share: 0 } });
    try {
      const scanned = await readBill(file, {
        quarterTurns: turns,
        signal: controller.signal,
        onProgress: (progress) => { if (!controller.signal.aborted) setStep({ name: "reading", file, progress }); },
      });
      if (controller.signal.aborted) return releasePictures(scanned);
      if (pictures.current) releasePictures(pictures.current);
      pictures.current = scanned;
      setStep({ name: "review", file, scanned, bill: extractBill(scanned.words, scanned.pages, { today, fromPhoto: scanned.fromPhoto }) });
    } catch (error) {
      if (controller.signal.aborted) return;
      setStep({ name: "failed", file, problem: error instanceof ScanError ? error.problem : "failed" });
    }
  }

  async function choose(chosen: File | undefined) {
    if (!chosen) return;
    const file = await shrinkBill(chosen);
    const problem = checkBill(file);
    if (problem) setStep({ name: "choose", problem });
    else void start(file);
  }

  function reset() {
    running.current?.abort();
    setStep({ name: "choose" });
  }

  if (step.name === "review") {
    return (
      <ScanReview
        key={step.scanned.pages[0].image}
        t={t} headingRef={heading} file={step.file} scanned={step.scanned} read={step.bill}
        categories={categories} assets={assets} householdId={householdId} today={today} aiReady={aiReady}
        onTurn={() => void start(step.file, (step.scanned.turns + 1) % 4)} onReset={reset}
      />
    );
  }

  if (step.name === "reading") {
    const { stage, share } = step.progress;
    const percent = stage === "opening" ? 4 : stage === "preparing" ? 10 : 10 + share * 90;
    return (
      <div className="max-w-xl rounded-xl border bg-card p-5 sm:p-8">
        <h2 className="text-lg font-semibold [overflow-wrap:anywhere]">{fill(s.reading, { file: step.file.name })}</h2>
        <div role="progressbar" aria-label={s.stages[stage]} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100} className="mt-5 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full origin-left rounded-full bg-brand transition-transform duration-300 ease-out" style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
        <p role="status" className="mt-3 text-sm font-medium">{s.stages[stage]}</p>
        <p className="mt-1 text-sm text-muted-foreground">{s.readingHint}</p>
        <Button variant="outline" className="mt-5" onClick={reset}>{s.cancel}</Button>
      </div>
    );
  }

  if (step.name === "failed") {
    return (
      <div className="max-w-xl rounded-xl border bg-card p-5 sm:p-8">
        <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{s.problemTitle}</h2>
        <p role="alert" className="mt-1.5 leading-relaxed text-slate-600">{s.problems[step.problem]}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {step.problem === "failed" && <Button onClick={() => void start(step.file)}>{s.tryAgain}</Button>}
          <Button variant={step.problem === "failed" ? "outline" : "default"} onClick={reset}>{s.another}</Button>
          <Button asChild variant="ghost"><Link href="/assets/new">{s.manual}</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-x-10 gap-y-7 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div>
        <ChooseBill t={s} problem={step.problem && t.form.fileProblems[step.problem]} onFile={(file) => void choose(file)} />
        <p className="mt-4"><Link href="/assets/new" className="inline-block py-2 text-sm font-medium text-brand hover:underline">{s.manual}</Link></p>
      </div>
      <div className="space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="flex items-center gap-2 font-semibold"><LockKeyhole className="size-4 text-slate-500" aria-hidden />{s.privacyTitle}</h2>
          <p className="mt-1.5 text-slate-600">{s.privacy}</p>
          <p className="mt-2 text-slate-600">{s.download}</p>
          {!aiReady && <p className="mt-2 text-slate-600">{s.ai.off}</p>}
        </section>
        <section>
          <h2 className="font-semibold">{s.tipsTitle}</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600 marker:text-slate-400">{s.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}

function ChooseBill({ t, problem, onFile }: { t: ScanLabels["scan"]; problem?: string; onFile: (file: File | undefined) => void }) {
  const [over, setOver] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // On a slow connection a bill can be chosen before the page is ready to hear about it.
  useEffect(() => {
    for (const input of box.current!.querySelectorAll("input")) {
      if (input.files?.length) input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, []);
  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    onFile(event.target.files?.[0]);
    // So that choosing the same file again still counts as a change.
    event.target.value = "";
  };
  return (
    <div
      ref={box}
      onDragOver={(event) => { event.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => { event.preventDefault(); setOver(false); onFile(event.dataTransfer.files[0]); }}
      className={cn("flex flex-col items-start rounded-xl border-2 border-dashed border-input bg-card p-6 transition-colors sm:items-center sm:py-14 sm:text-center", over && "border-brand bg-accent")}
    >
      <h2 className="text-lg font-semibold">{t.dropTitle}</h2>
      <p id="scan-hint" className="mt-1 text-sm text-muted-foreground">{t.dropHint}</p>
      <div className="mt-5 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
        {/* Only phones and tablets open their camera from this, so a computer doesn't show it. */}
        <span className="relative hidden pointer-coarse:flex">
          <input id="camera" type="file" accept="image/jpeg,image/png" capture="environment" aria-describedby="scan-hint" onChange={pick} className="peer sr-only" />
          <label htmlFor="camera" className={cn(buttonVariants({ size: "lg" }), "w-full cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring")}><Camera aria-hidden />{t.takePhoto}</label>
        </span>
        <span className="relative flex">
          <input id="scan-file" type="file" accept="application/pdf,image/jpeg,image/png" aria-describedby="scan-hint" onChange={pick} className="peer sr-only" />
          <label
            htmlFor="scan-file"
            className={cn(buttonVariants({ size: "lg" }), "w-full cursor-pointer pointer-coarse:border pointer-coarse:border-input pointer-coarse:bg-card pointer-coarse:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring")}
          ><FileUp aria-hidden />{t.chooseFile}</label>
        </span>
      </div>
      {problem && <Notice tone="error" className="mt-5 text-left">{problem}</Notice>}
    </div>
  );
}
