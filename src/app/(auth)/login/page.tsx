import type { Metadata } from "next";
import Link from "next/link";
import { AuthNotice } from "@/components/auth/auth-notice";
import { LoginForm } from "@/components/auth/login-form";
import { getMessages } from "@/i18n";
import { safeNextPath, withNext } from "@/lib/auth/routes";
import { isSupabaseConfigured } from "@/lib/env";

const { auth: t } = getMessages();
export const metadata: Metadata = { title: t.login.title };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, notice } = await searchParams;
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">{t.login.title}</h1>
      <AuthNotice code={notice} />
      <LoginForm t={t} next={safeNextPath(next)} disabled={!isSupabaseConfigured} />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t.login.noAccount}{" "}
        <Link href={withNext("/register", safeNextPath(next))} className="font-medium text-brand hover:underline">{t.login.register}</Link>
      </p>
    </>
  );
}
