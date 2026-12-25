"use client";

import { useRouter, usePathname } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { Select } from "@/components/ui/select";

type Filter = { name: string; label: string; value: string; all: string; options: { value: string; label: string }[] };

/** Filters that live in the address, so the back button and the download link follow them. */
export function UrlFilters({ filters }: { filters: Filter[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  // Shows the new choice at once, while the list is still on its way.
  const [values, setValue] = useOptimistic(
    Object.fromEntries(filters.map((filter) => [filter.name, filter.value])),
    (current, [name, value]: [string, string]) => ({ ...current, [name]: value }),
  );

  function change(name: string, value: string) {
    const query = new URLSearchParams();
    for (const filter of filters) {
      const next = filter.name === name ? value : values[filter.name];
      if (next) query.set(filter.name, next);
    }
    startTransition(() => {
      setValue([name, value]);
      router.replace(query.size > 0 ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <div role="search" aria-busy={pending} className="grid grid-cols-2 gap-2.5 sm:flex">
      {filters.map((filter, index) => (
        <div key={filter.name} className={index === 0 ? "col-span-2 sm:w-60" : "min-w-0 sm:w-48"}>
          <Select aria-label={filter.label} value={values[filter.name]} onChange={(event) => change(filter.name, event.target.value)}>
            <option value="">{filter.all}</option>
            {filter.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </div>
      ))}
    </div>
  );
}
