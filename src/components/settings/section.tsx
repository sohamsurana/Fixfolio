/** One setting: what it is on the left, and what you can do about it on the right or below. */
export function SettingsSection({ title, body, action, children }: {
  title: string; body?: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <section className="border-t py-6">
      <div className="flex flex-col gap-x-8 gap-y-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          {body && <div className="mt-1 max-w-prose leading-relaxed text-muted-foreground">{body}</div>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children && <div className="mt-4 [&>dl]:-mb-3 [&>dl]:border-b-0">{children}</div>}
    </section>
  );
}
