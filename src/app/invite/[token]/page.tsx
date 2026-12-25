import type { Metadata } from "next";
import Link from "next/link";
import { DetailsList } from "@/components/assets/details-list";
import { Logo } from "@/components/logo";
import { AcceptInvitation } from "@/components/provider/accept-invitation";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { fill, getMessages, plural } from "@/i18n";
import { withNext } from "@/lib/auth/routes";
import { getCurrentUser } from "@/lib/auth/user";
import { getTechnician } from "@/lib/provider/data";
import { isDatabaseBehind } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { isInvitationToken } from "@/lib/technicians/validation";

const { app } = getMessages();
const t = app.invitation;
// The address is the key to the invitation, so it must not be passed on to other sites.
export const metadata: Metadata = { title: t.title, robots: { index: false }, referrer: "no-referrer" };

export default async function InvitationPage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16 pt-8 sm:pt-20">
      <Logo className="self-start sm:self-center" />
      <div className="mt-8 sm:rounded-xl sm:border sm:bg-card sm:p-8"><Invitation token={token} /></div>
    </main>
  );
}

function Message({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <>
      <h1 className="text-2xl font-semibold [overflow-wrap:anywhere]">{title}</h1>
      <p className="mt-3 leading-relaxed text-slate-600">{body}</p>
      {children && <div className="mt-7 grid gap-2.5">{children}</div>}
    </>
  );
}

async function Invitation({ token }: { token: string }) {
  if (!isInvitationToken(token)) return <Message title={t.goneTitle} body={t.goneBody} />;
  const path = `/invite/${token}`;
  if (!(await getCurrentUser())) {
    // Nothing about the customer is shown until someone logs in.
    return (
      <Message title={t.title} body={t.signedOutBody}>
        <Button asChild size="lg"><Link href={withNext("/register", path)}>{t.register}</Link></Button>
        <Button asChild size="lg" variant="outline"><Link href={withNext("/login", path)}>{t.login}</Link></Button>
      </Message>
    );
  }

  const supabase = await createClient();
  const [technician, { data, error }] = await Promise.all([getTechnician(), supabase.rpc("preview_invitation", { p_token: token })]);
  if (isDatabaseBehind(error)) return <Notice tone="info">{app.databaseUpdate}</Notice>;
  if (error) throw new Error(`Invitation could not load: ${error.code}`);
  const invitation = data[0];
  if (!invitation) {
    return (
      <Message title={t.goneTitle} body={technician ? `${t.goneBody} ${t.goneAccepted}` : t.goneBody}>
        {technician && <Button asChild size="lg" variant="outline"><Link href="/provider">{t.goneAction}</Link></Button>}
      </Message>
    );
  }
  if (invitation.own_household) {
    return <Message title={t.ownTitle} body={t.ownBody}><Button asChild size="lg" variant="outline"><Link href="/technicians">{t.ownAction}</Link></Button></Message>;
  }

  return (
    <>
      <h1 className="text-2xl font-semibold [overflow-wrap:anywhere]">{fill(t.from, { name: invitation.customer_name || t.someone })}</h1>
      <p className="mt-3 leading-relaxed text-slate-600">{t.asks}</p>
      <div className="my-6">
        <DetailsList
          rows={[
            { label: t.category, value: invitation.category_name },
            { label: t.length, value: plural(app.units.day, invitation.access_days) },
            { label: t.history, value: invitation.can_view_history ? t.historyYes : t.historyNo },
          ]}
        />
      </div>
      <p className="mb-6 text-sm leading-relaxed text-slate-600">{technician ? t.share : t.needsProfile}</p>
      {technician ? (
        <AcceptInvitation token={token} labels={{ accept: t.accept, accepting: t.accepting, failed: app.technicians.failed }} />
      ) : (
        <Button asChild size="lg" className="w-full"><Link href={`/provider/profile?next=${encodeURIComponent(path)}`}>{t.setUp}</Link></Button>
      )}
    </>
  );
}
