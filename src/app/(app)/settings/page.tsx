import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { DetailsList } from "@/components/assets/details-list";
import { EmailSwitch } from "@/components/notifications/email-switch";
import { PhoneSwitch } from "@/components/notifications/phone-switch";
import { SettingsSection } from "@/components/settings/section";
import { ThemePicker } from "@/components/settings/theme-picker";
import { Button } from "@/components/ui/button";
import { fill, getMessages } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";
import { getEmailPreference, getPushKey } from "@/lib/notifications/data";
import { getPlan } from "@/lib/plans/data";
import { profileInput } from "@/lib/profile/input";

const { app, pricing, theme } = getMessages();
const { settings: t, profile: fields, notifications: alerts, service } = app;
export const metadata: Metadata = { title: t.title };

export default async function SettingsPage() {
  const [viewer, email, pushKey, plan] = await Promise.all([requireViewer(), getEmailPreference(), getPushKey(), getPlan()]);
  const saved = profileInput(viewer);
  const place = [saved.city, saved.state].filter(Boolean).join(", ");
  const [before, after] = t.dataSheet.split("{link}");
  const text = (value: string, missing = app.common.notAdded) => ({ value: value || missing, empty: !value });
  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title} intro={t.intro} />
      <SettingsSection
        title={t.account}
        action={<Button asChild variant="outline"><Link href="/profile">{t.editProfile}</Link></Button>}
      >
        <DetailsList
          rows={[
            { label: fields.fullName, ...text(saved.full_name) },
            { label: fields.email, value: viewer.email },
            { label: t.phone, ...text(saved.phone) },
            { label: t.place, ...text(place) },
            { label: t.household, ...text(saved.household_name, t.householdUnnamed) },
          ]}
        />
      </SettingsSection>
      <SettingsSection
        title={t.password} body={t.passwordBody}
        action={<Button asChild variant="outline"><Link href="/settings/password">{t.changePassword}</Link></Button>}
      />
      <SettingsSection title={t.notifications} body={t.notificationsBody}>
        <div className="space-y-3">
          <PhoneSwitch publicKey={pushKey} t={alerts.phone} />
          <EmailSwitch
            initial={email.wanted} label={alerts.email}
            hint={email.ready ? fill(alerts.emailHint, { email: viewer.email }) : alerts.emailNotReady}
            messages={{ on: alerts.emailOn, off: alerts.emailOff, failed: alerts.failed }}
          />
        </div>
      </SettingsSection>
      <SettingsSection title={theme.label} body={t.themeBody} action={<ThemePicker t={theme} />} />
      <SettingsSection title={t.language} body={t.languageBody} />
      <SettingsSection
        title={t.plan} body={fill(t.planBody, { plan: pricing[plan.name].name })}
        action={<Button asChild variant="outline"><Link href="/subscription">{t.planAction}</Link></Button>}
      />
      <SettingsSection
        title={t.data}
        body={
          <>
            <p>{t.dataBody}</p>
            <p className="mt-2">{before}<Link href="/service-history" className="font-medium text-brand underline underline-offset-4">{service.title}</Link>{after}</p>
          </>
        }
        // A plain link, because the page should not be swapped for a file.
        action={<Button asChild variant="outline"><a href="/settings/export" download><Download aria-hidden />{t.dataAction}</a></Button>}
      />
      <SettingsSection
        title={t.delete} body={t.deleteBody}
        action={<Button asChild variant="outline" className="text-destructive-foreground"><Link href="/settings/delete-account">{t.deleteAction}</Link></Button>}
      />
    </div>
  );
}
