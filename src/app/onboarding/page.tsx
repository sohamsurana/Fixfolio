import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { DEFAULT_SIGNED_IN_PATH } from "@/lib/auth/routes";
import { getViewer } from "@/lib/auth/viewer";
import { getTechnician } from "@/lib/provider/data";
import { profileInput } from "@/lib/profile/input";

const { app, common } = getMessages();
export const metadata: Metadata = { title: app.onboarding.title, robots: { index: false } };

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const [viewer, technician, { home }] = await Promise.all([getViewer(), getTechnician(), searchParams]);
  if (viewer.profile.onboarded_at) redirect(DEFAULT_SIGNED_IN_PATH);
  // A technician may never want a home here. They set one up only if they ask to.
  if (technician && home === undefined) redirect("/provider");
  return (
    <main id="main" className="mx-auto w-full max-w-lg flex-1 px-5 pb-16 pt-5 sm:pt-12">
      <div className="flex items-center justify-between">
        <Logo href="/onboarding" />
        <form action="/auth/signout" method="post"><Button type="submit" variant="ghost" size="sm" className="-mr-3">{common.signOut}</Button></form>
      </div>
      <div className="mt-8 sm:rounded-xl sm:border sm:bg-card sm:p-8">
        <OnboardingForm t={{ onboarding: app.onboarding, profile: app.profile, common: app.common }} email={viewer.email} initial={profileInput(viewer)} />
      </div>
      <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
        {app.provider.onboarding}{" "}
        <Link href="/provider" className="font-medium text-brand hover:underline">{technician ? app.provider.area : app.provider.fromProfileAction}</Link>
        {!technician && <>. {app.provider.onboardingInvite}</>}
      </p>
    </main>
  );
}
