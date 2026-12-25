import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { BusinessForm } from "@/components/provider/business-form";
import { ThemePicker } from "@/components/settings/theme-picker";
import { getMessages } from "@/i18n";
import { listCategories } from "@/lib/assets/data";
import { safeNextPath } from "@/lib/auth/routes";
import { getTechnician } from "@/lib/provider/data";

const { app, theme } = getMessages();
const t = app.provider.profile;
export const metadata: Metadata = { title: t.title };

export default async function BusinessPage({ searchParams }: PageProps<"/provider/profile">) {
  const [technician, categories, { next }] = await Promise.all([getTechnician(), listCategories(), searchParams]);
  const { provider, profile, problems, common, form, databaseUpdate } = app;
  return (
    <>
      <PageHeader title={technician ? t.title : t.setupTitle} intro={technician ? t.intro : t.setupIntro} />
      <BusinessForm
        t={{ provider, profile, problems, common, form, databaseUpdate }}
        isNew={!technician}
        categories={categories}
        next={safeNextPath(next, "/provider")}
        initial={{
          business_name: technician?.business_name ?? "",
          contact_phone: technician?.contact_phone?.replace(/^\+91(\d{5})(\d{5})$/, "$1 $2") ?? "",
          contact_email: technician?.contact_email ?? "",
          state: technician?.state ?? "",
          city: technician?.city ?? "",
          service_areas: technician?.service_areas.join(", ") ?? "",
          about: technician?.about ?? "",
        }}
        initialCategories={technician?.technician_services.map((service) => service.category_id) ?? []}
      />
      <ThemePicker t={theme} showLabel className="mt-10 max-w-xl border-t pt-6" />
    </>
  );
}
