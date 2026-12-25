import type { Metadata } from "next";
import Link from "next/link";
import { AuthNotice } from "@/components/auth/auth-notice";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { Notice } from "@/components/ui/notice";
import { getMessages } from "@/i18n";
import { isSupabaseConfigured } from "@/lib/env";

const { auth: t } = getMessages();
export const metadata: Metadata = { title: t.forgot.title };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const { notice } = await searchParams;
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">{t.forgot.title}</h1>
      {notice === "link-expired" ? (
        <Notice tone="error" className="mb-5">{t.reset.expiredTitle}. {t.reset.expiredBody}</Notice>
      ) : (
        <AuthNotice />
      )}
      <ForgotPasswordForm t={t} disabled={!isSupabaseConfigured} />
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-brand hover:underline">{t.forgot.back}</Link>
      </p>
    </>
  );
}
