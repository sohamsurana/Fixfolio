export function DetailsList({ rows }: { rows: { label: string; value: React.ReactNode; empty?: boolean }[] }) {
  return (
    <dl className="divide-y border-y">
      {rows.map(({ label, value, empty }) => (
        <div key={label} className="grid grid-cols-[minmax(7.5rem,2fr)_3fr] gap-4 py-3 text-[0.9375rem]">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className={empty ? "text-muted-foreground" : "font-medium tabular-nums [overflow-wrap:anywhere]"}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
