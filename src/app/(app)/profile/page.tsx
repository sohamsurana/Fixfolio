import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { ProfileForm } from "@/components/app/profile-form";
import { getMessages } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";
import { profileInput } from "@/lib/profile/input";

const { profile: t, common } = getMessages().app;
export const metadata: Metadata = { title: t.title };

export default async function ProfilePage() {
  const viewer = await requireViewer();
  return (
    <div className="max-w-xl">
      <PageHeader title={t.title} intro={t.intro} />
      <ProfileForm t={t} common={common} email={viewer.email} initial={profileInput(viewer)} />
    </div>
  );
}
