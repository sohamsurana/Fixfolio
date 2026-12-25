import { Label } from "radix-ui";
import { cn } from "@/lib/utils";

export type FieldControlProps = {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

/** A label, a control and its hint or error, wired together for screen readers. */
export function Field({
  id,
  label,
  hint,
  error,
  action,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  action?: React.ReactNode;
  className?: string;
  children: (props: FieldControlProps) => React.ReactNode;
}) {
  const message = error || hint;
  const messageId = `${id}-message`;
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-4">
        <Label.Root htmlFor={id} className="text-sm font-medium">
          {label}
        </Label.Root>
        {action}
      </div>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? messageId : undefined,
      })}
      {message && (
        <p
          id={messageId}
          className={cn("text-sm", error ? "text-destructive-foreground" : "text-muted-foreground")}
        >
          {message}
        </p>
      )}
    </div>
  );
}
