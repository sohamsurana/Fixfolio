import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/user";
import { isSupabaseConfigured } from "@/lib/env";

const { auth: t } = getMessages();
export const metadata: Metadata = { title: t.reset.title };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  // The link in the email signs the person in, so no session means a dead link.
  const user = isSupabaseConfigured ? await getCurrentUser() : null;
  if (!user) {
    return (
      <>
        <h1 className="text-2xl font-semibold">{t.reset.expiredTitle}</h1>
        <p className="mb-6 mt-3 leading-relaxed text-slate-600">{t.reset.expiredBody}</p>
        <Button asChild className="w-full"><Link href="/forgot-password">{t.reset.expiredCta}</Link></Button>
      </>
    );
  }
  // Someone who logged in with a password changes it in settings, which asks for the current one.
  if (user.usedPassword) redirect("/settings/password");
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">{t.reset.title}</h1>
      <ResetPasswordForm t={t} />
    </>
  );
}
