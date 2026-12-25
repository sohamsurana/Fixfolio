"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./category-icon";

/** The asset's photo, or its category icon when there is none or it won't load. */
export function AssetPhoto({ url, slug, className, iconClassName = "size-7" }: { url: string | null; slug: string; className?: string; iconClassName?: string }) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100 text-slate-500", className)}>
      {url && url !== brokenUrl ? (
        // A private link that expires, so the image optimiser can't cache it. Photos are shrunk before upload instead.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setBrokenUrl(url)} className="size-full object-cover" />
      ) : (
        <CategoryIcon slug={slug} className={iconClassName} />
      )}
    </span>
  );
}
