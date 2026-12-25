import { BellRing, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { ReminderList } from "@/components/records/reminder-list";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getMessages } from "@/i18n";
import { todayInIndia } from "@/lib/dates";
import { listReminders } from "@/lib/reminders/data";
import { reminderState, type ReminderState } from "@/lib/reminders/schedule";

const { app } = getMessages();
const t = app.reminders;
export const metadata: Metadata = { title: t.title };

const groups: ReminderState[] = ["overdue", "soon", "later", "done"];

export default async function RemindersPage() {
  const reminders = await listReminders();
  const add = <Button asChild><Link href="/reminders/new"><Plus aria-hidden />{t.add}</Link></Button>;
  if (reminders.length === 0) {
    return (
      <>
        <PageHeader title={t.title} />
        <EmptyState icon={BellRing} title={t.emptyTitle} body={t.emptyBody} className="rounded-xl border bg-card p-5 sm:p-8">{add}</EmptyState>
        <p className="mt-5 text-sm text-muted-foreground">{t.warrantyNote}</p>
      </>
    );
  }
  const today = todayInIndia();
  return (
    <>
      <PageHeader title={t.title} intro={t.intro}>{add}</PageHeader>
      <div className="max-w-3xl space-y-8">
        {groups.map((group) => {
          const inGroup = reminders.filter((reminder) => reminderState(reminder, today) === group);
          if (group === "done") inGroup.reverse();
          return inGroup.length > 0 && (
            <section key={group} aria-label={t.groups[group]}>
              <h2 className="mb-2 text-lg font-semibold">{t.groups[group]}</h2>
              <ReminderList reminders={inGroup} today={today} t={app} />
            </section>
          );
        })}
        <p className="text-sm text-muted-foreground">{t.warrantyNote}</p>
      </div>
    </>
  );
}
