import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { DEFAULT_SIGNED_IN_PATH } from "@/lib/auth/routes";
import { getViewer } from "@/lib/auth/viewer";
import { profileInput } from "@/lib/profile/input";

const { app, common } = getMessages();
export const metadata: Metadata = { title: app.onboarding.title, robots: { index: false } };

export default async function OnboardingPage() {
  const viewer = await getViewer();
  if (viewer.profile.onboarded_at) redirect(DEFAULT_SIGNED_IN_PATH);
  return (
    <main id="main" className="mx-auto w-full max-w-lg flex-1 px-5 pb-16 pt-5 sm:pt-12">
      <div className="flex items-center justify-between">
        <Logo href="/onboarding" />
        <form action="/auth/signout" method="post"><Button type="submit" variant="ghost" size="sm" className="-mr-3">{common.signOut}</Button></form>
      </div>
      <div className="mt-8 sm:rounded-xl sm:border sm:bg-card sm:p-8">
        <OnboardingForm t={{ onboarding: app.onboarding, profile: app.profile, common: app.common }} email={viewer.email} initial={profileInput(viewer)} />
      </div>
    </main>
  );
}
