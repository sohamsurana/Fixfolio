import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { DeleteAccountForm } from "@/components/settings/delete-account-form";
import { getMessages, plural } from "@/i18n";
import { requireViewer } from "@/lib/auth/viewer";
import { getTechnician } from "@/lib/provider/data";
import { createClient } from "@/lib/supabase/server";

const { app, auth } = getMessages();
const t = app.deleteAccount;
export const metadata: Metadata = { title: t.title };

async function countSaved(householdId: string) {
  const supabase = await createClient();
  const count = async (table: "assets" | "service_records" | "documents") => {
    const result = await supabase.from(table).select("id", { count: "exact", head: true }).eq("household_id", householdId);
    if (result.error) throw new Error(`${table} could not be counted`);
    return result.count ?? 0;
  };
  const [assets, services, documents] = await Promise.all([count("assets"), count("service_records"), count("documents")]);
  return { assets, services, documents };
}

export default async function DeleteAccountPage() {
  const viewer = await requireViewer();
  const [counts, technician] = await Promise.all([countSaved(viewer.household.id), getTechnician()]);
  const items = [
    ...(["assets", "services", "documents"] as const).filter((kind) => counts[kind] > 0).map((kind) => plural(t.items[kind], counts[kind])),
    ...(counts.assets > 0 ? [t.items.sharing] : []),
    ...(technician ? [t.items.technician] : []),
    t.items.login,
  ];
  return (
    <div className="max-w-xl">
      <PageHeader title={t.title} intro={t.intro} />
      <h2 className="font-semibold">{t.goes}</h2>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
      <p className="mb-8 mt-5 leading-relaxed">
        {t.download}{" "}
        <a href="/settings/export" download className="font-medium text-brand underline underline-offset-4">{t.downloadAction}</a>
      </p>
      <DeleteAccountForm t={t} auth={auth} email={viewer.email} />
    </div>
  );
}
