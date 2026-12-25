import { SearchX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getMessages } from "@/i18n";

export default function AppNotFound() {
  const t = getMessages().app.notFound;
  return (
    <EmptyState icon={SearchX} title={t.title} body={t.body}>
      <Button asChild><Link href="/assets">{t.action}</Link></Button>
    </EmptyState>
  );
}
