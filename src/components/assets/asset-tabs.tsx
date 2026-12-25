"use client";

import { Tabs } from "radix-ui";
import { useEffect, useRef, useState } from "react";

/** All six tabs arrive with the page, so switching never waits for the network. */
export function AssetTabs({ label, tabs, initial }: {
  label: string;
  tabs: { id: string; label: string; content: React.ReactNode }[];
  initial?: string;
}) {
  const [current, setCurrent] = useState(tabs.some((tab) => tab.id === initial) ? initial! : tabs[0].id);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // On a phone the row scrolls sideways. Bring the chosen tab into view without moving the page.
    const row = list.current;
    const tab = row?.querySelector<HTMLElement>("[data-state=active]");
    if (row && tab) row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2 });
  }, [current]);

  function choose(id: string) {
    setCurrent(id);
    window.history.replaceState(null, "", id === tabs[0].id ? window.location.pathname : `?tab=${id}`);
  }

  return (
    <Tabs.Root value={current} onValueChange={choose}>
      <Tabs.List ref={list} aria-label={label} className="relative -mx-4 flex overflow-x-auto overscroll-x-contain border-b px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {tabs.map((tab) => (
          <Tabs.Trigger
            key={tab.id}
            value={tab.id}
            className="-mb-px h-11 shrink-0 select-none whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors first:pl-0 hover:text-foreground focus-visible:-outline-offset-2 data-[state=active]:border-brand data-[state=active]:text-foreground"
          >
            {tab.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab) => <Tabs.Content key={tab.id} value={tab.id} className="pt-6">{tab.content}</Tabs.Content>)}
    </Tabs.Root>
  );
}
