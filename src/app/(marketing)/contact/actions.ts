"use server";

import { z } from "zod";
import { getMessages } from "@/i18n";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const { errors, sent } = getMessages().contact;

const contactSchema = z.object({
  name: z.string().trim().min(1, errors.name).max(120, errors.name),
  email: z.email(errors.email).max(254, errors.email),
  message: z.string().trim().min(10, errors.message).max(4000, errors.message),
});

export type ContactState = {
  status: "idle" | "sent" | "error";
  message?: string;
  fieldErrors?: { name?: string[]; email?: string[]; message?: string[] };
  values?: { name: string; email: string; message: string };
};

export async function sendContactMessage(_previous: ContactState, formData: FormData): Promise<ContactState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const values = { name: text("name"), email: text("email").trim(), message: text("message") };

  // People never see this field, so only a bot fills it in.
  if (text("company")) return { status: "sent", message: sent };

  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }
  if (!isSupabaseConfigured) return { status: "error", message: errors.notConfigured, values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_contact_message", {
    p_name: parsed.data.name,
    p_email: parsed.data.email,
    p_message: parsed.data.message,
  });
  if (error) {
    console.error("Contact message failed", error.code);
    return { status: "error", message: errors.failed, values };
  }
  if (data === "rate_limited") return { status: "error", message: errors.rateLimited, values };
  return { status: "sent", message: sent };
}
