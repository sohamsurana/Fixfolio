import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { PasswordForm } from "@/components/settings/password-form";
import { getMessages } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";

const { app, auth } = getMessages();
const t = app.passwordForm;
export const metadata: Metadata = { title: t.title };

export default async function PasswordPage() {
  const viewer = await requireViewer();
  return (
    <div className="max-w-md">
      <PageHeader title={t.title} intro={t.intro} />
      <PasswordForm t={t} auth={auth} email={viewer.email} />
    </div>
  );
}
