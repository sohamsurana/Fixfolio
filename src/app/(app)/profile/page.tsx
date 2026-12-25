import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { ProfileForm } from "@/components/app/profile-form";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";
import { getTechnician } from "@/lib/provider/data";
import { profileInput } from "@/lib/profile/input";

const { profile: t, common, provider, plan } = getMessages().app;
export const metadata: Metadata = { title: t.title };

export default async function ProfilePage() {
  const [viewer, technician] = await Promise.all([requireViewer(), getTechnician()]);
  return (
    <div className="max-w-xl">
      <PageHeader title={t.title} intro={t.intro} />
      <ProfileForm t={t} common={common} email={viewer.email} initial={profileInput(viewer)} />
      <section className="mt-10 border-t pt-7">
        <h2 className="text-lg font-semibold">{plan.fromProfile}</h2>
        <p className="mt-1 leading-relaxed text-slate-600">{plan.fromProfileBody}</p>
        <Button asChild variant="outline" className="mt-4"><Link href="/subscription">{plan.fromProfileAction}</Link></Button>
      </section>
      <section className="mt-8 border-t pt-7">
        <h2 className="text-lg font-semibold">{provider.fromProfile}</h2>
        <p className="mt-1 leading-relaxed text-slate-600">{provider.fromProfileBody}</p>
        <Button asChild variant="outline" className="mt-4"><Link href="/provider">{technician ? provider.area : provider.fromProfileAction}</Link></Button>
      </section>
    </div>
  );
}
