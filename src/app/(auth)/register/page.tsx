import type { Metadata } from "next";
import Link from "next/link";
import { AuthNotice } from "@/components/auth/auth-notice";
import { RegisterForm } from "@/components/auth/register-form";
import { getMessages } from "@/i18n";
import { safeNextPath, withNext } from "@/lib/auth/routes";
import { isSupabaseConfigured } from "@/lib/env";

const { auth: t, nav } = getMessages();
export const metadata: Metadata = { title: t.register.title };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const next = safeNextPath((await searchParams).next);
  return (
    <>
      <AuthNotice />
      <RegisterForm
        t={t}
        legal={{ terms: nav.terms.toLowerCase(), privacy: nav.privacy.toLowerCase() }}
        next={next}
        disabled={!isSupabaseConfigured}
      />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t.register.haveAccount}{" "}
        <Link href={withNext("/login", next)} className="font-medium text-brand hover:underline">{t.login.submit}</Link>
      </p>
    </>
  );
}
