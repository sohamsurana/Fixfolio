import { Badge } from "@/components/ui/badge";
import { featureAvailability, type FeatureKey } from "@/config/features";
import { getMessages } from "@/i18n";

export function FeatureList({ only, showStatus = false }: { only?: FeatureKey[]; showStatus?: boolean }) {
  const { features, common } = getMessages();
  const entries = Object.entries(features.items) as [keyof typeof features.items, { title: string; body: string }][];
  return (
    <dl className="divide-y border-y border-slate-300">
      {entries
        .filter(([key]) => !only || only.includes(key))
        .map(([key, item]) => (
          <div key={key} className="grid gap-1.5 py-5 md:grid-cols-[2fr_3fr] md:items-baseline md:gap-10 md:py-6">
            <dt className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold tracking-tight">
              {item.title}
              {showStatus && !featureAvailability[key] && <Badge className="tracking-normal">{common.comingSoon}</Badge>}
            </dt>
            <dd className="max-w-prose leading-relaxed text-slate-600">{item.body}</dd>
          </div>
        ))}
    </dl>
  );
}
