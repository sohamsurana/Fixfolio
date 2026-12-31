import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { EmailSwitch } from "@/components/notifications/email-switch";
import { MarkAllRead } from "@/components/notifications/mark-all-read";
import { NotificationItem } from "@/components/notifications/notification-item";
import { PhoneSwitch } from "@/components/notifications/phone-switch";
import { EmptyState } from "@/components/ui/empty-state";
import { fill, getMessages, plural } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";
import { formatDate } from "@/lib/format";
import { countUnread, getEmailPreference, getNotifications, getPushKey, type NotificationRow } from "@/lib/notifications/data";

const t = getMessages().app.notifications;
export const metadata: Metadata = { title: t.title };

/** Words the alert from its details, so it can be shown in any language later. */
function wording({ kind, title, details }: NotificationRow) {
  const { asset_name: asset, date, warranty_type: type, event, business } = (details ?? {}) as Record<string, string | undefined>;
  if (event === "accepted" || event === "sent") return { text: fill(t[event], { business: business ?? "" }), asset };
  if (!date) return { text: title, asset };
  const template = kind === "warranty" ? (type === "extended" ? t.warrantyExtended : t.warranty) : t.maintenance;
  return { text: fill(template, { title, date: formatDate(date) }), asset };
}

export default async function NotificationsPage() {
  const [viewer, notifications, email, pushKey, unread] = await Promise.all([requireViewer(), getNotifications(), getEmailPreference(), getPushKey(), countUnread()]);
  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title}>{unread > 0 && <MarkAllRead label={t.markAll} done={t.markedAll} failed={t.failed} />}</PageHeader>
      {notifications.length === 0 ? (
        <EmptyState icon={Bell} title={t.emptyTitle} body={t.emptyBody} className="rounded-xl border bg-card p-5 sm:p-8" />
      ) : (
        <ul className="divide-y border-y">
          {notifications.map((notification) => {
            const { text, asset } = wording(notification);
            return (
              <NotificationItem
                key={notification.id} id={notification.id} href={notification.link ?? "/notifications"} text={text} asset={asset}
                date={formatDate(notification.created_at)} kind={notification.kind} unread={!notification.read_at} newLabel={t.new}
              />
            );
          })}
        </ul>
      )}
      <section className="mt-8 space-y-3">
        <PhoneSwitch publicKey={pushKey} t={t.phone} />
        <EmailSwitch
          initial={email.wanted} label={t.email}
          hint={email.ready ? fill(t.emailHint, { email: viewer.email }) : t.emailNotReady}
          messages={{ on: t.emailOn, off: t.emailOff, failed: t.failed }}
        />
      </section>
      <p className="sr-only" role="status">{unread > 0 ? plural(t.unread, unread) : t.none}</p>
    </div>
  );
}
