"use server";

import { requireViewer } from "@/lib/auth/viewer";
import { isAiConfigured, readTextWithAi } from "@/lib/scan/ai";
import type { AiBill } from "@/lib/scan/ai-result";
import { createClient } from "@/lib/supabase/server";

const MAX_TEXT = 12_000;

export type AiReadingResult = { ok: true; bill: AiBill } | { ok: false; reason: "off" | "limit" | "failed" };

/** Sends a bill's text to the AI service. Called only from the button that says so. */
export async function readBillWithAi(text: string): Promise<AiReadingResult> {
  await requireViewer();
  if (!isAiConfigured()) return { ok: false, reason: "off" };
  if (typeof text !== "string" || !text.trim()) return { ok: false, reason: "failed" };
  const supabase = await createClient();
  const { data: allowed, error } = await supabase.rpc("claim_ai_scan");
  // Without a working limit nothing is sent, because each reading costs money.
  if (error) {
    console.error("AI limit could not be checked", error.code);
    return { ok: false, reason: "failed" };
  }
  if (!allowed) return { ok: false, reason: "limit" };
  try {
    return { ok: true, bill: await readTextWithAi(text.slice(0, MAX_TEXT)) };
  } catch (cause) {
    console.error(cause instanceof Error ? cause.message.slice(0, 120) : "AI reading failed");
    return { ok: false, reason: "failed" };
  }
}
