import type { Metadata } from "next";
import Link from "next/link";
import { AuthNotice } from "@/components/auth/auth-notice";
import { fill, getMessages } from "@/i18n";
import { requireUser } from "@/lib/auth/user";
import { createClient } from "@/lib/supabase/server";

const { dashboard: t } = getMessages();
export const metadata: Metadata = { title: t.title };

/** Proves the account works end to end. Phase 2 replaces it with the real dashboard. */
export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const { notice } = await searchParams;
  const supabase = await createClient();

  const [profile, household, assets] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).single(),
    supabase.from("households").select("name").eq("owner_id", user.id).order("created_at").limit(1).single(),
    supabase.from("assets").select("id", { count: "exact", head: true }),
  ]);
  if (profile.error || household.error || assets.error) {
    const { code } = profile.error ?? household.error ?? assets.error!;
    throw new Error(`Dashboard could not load: ${code}`);
  }

  const name = profile.data.full_name;
  const rows = [
    [t.account, user.email],
    [t.household, household.data.name],
    [t.assets, String(assets.count ?? 0)],
  ];

  return (
    <div className="max-w-2xl">
      <AuthNotice code={notice} />
      <h1 className="break-words text-3xl font-semibold sm:text-4xl">{name ? fill(t.greeting, { name }) : t.greetingNoName}</h1>
      <p className="mt-2 text-lg text-slate-600">{t.ready}</p>
      <dl className="mt-8 border-t border-slate-300">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 border-b py-3.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mt-12 text-xl font-semibold">{t.nextTitle}</h2>
      <p className="mt-2 leading-relaxed text-slate-600">{t.nextBody}</p>
      <Link href="/features" className="mt-3 inline-block py-2 font-medium text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand">{t.seeFeatures}</Link>
    </div>
  );
}
