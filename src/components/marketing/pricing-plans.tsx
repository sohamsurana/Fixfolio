import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { plans } from "@/config/plans";
import { fill, getMessages } from "@/i18n";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PricingPlans() {
  const { pricing: t } = getMessages();
  const columns = [
    {
      ...t.free,
      price: formatINR(plans.free.priceInr),
      items: t.free.items.map((item) =>
        fill(item, { assets: plans.free.assetLimit, storage: plans.free.documentMb, scans: plans.free.billScans }),
      ),
      note: null,
    },
    {
      ...t.premium,
      price: formatINR(plans.premium.priceInr),
      items: t.premium.items.map((item) => fill(item, { scans: plans.premium.billScansPerYear })),
      cta: null,
    },
    { ...t.technician, price: formatINR(plans.technician.priceInr), cta: null },
  ];

  return (
    <div className="overflow-hidden rounded-xl border bg-card lg:grid lg:grid-cols-[1.25fr_1fr_1fr]">
      {columns.map((plan, index) => (
        <div key={plan.name} className={cn("flex flex-col p-6 sm:p-8", index > 0 && "border-t bg-background lg:border-l lg:border-t-0")}>
          <h3 className="text-lg font-semibold">{plan.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
          <p className="mt-5">
            <span className={cn("font-semibold tracking-tight tabular-nums", index === 0 ? "text-5xl" : "text-3xl")}>{plan.price}</span>
            {plan.period && <span className="ml-1.5 text-muted-foreground">{plan.period}</span>}
          </p>
          <ul className="mb-8 mt-6 space-y-2.5 text-[0.9375rem]">
            {plan.items.map((item) => (
              <li key={item} className="flex gap-2.5">
                <Check className="mt-1 size-4 shrink-0 text-brand" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-auto">
            {plan.cta ? (
              <Button asChild size="lg" className="w-full sm:w-auto"><Link href="/register">{plan.cta}</Link></Button>
            ) : (
              <p className="text-sm text-muted-foreground">{plan.note}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
