import Link from "next/link";
import { cn } from "@/lib/utils";

/** The mark is a page of a ledger, with the latest entry in blue. */
export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-primary", className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="7" className="fill-logo" />
        <path d="M8 10.5h16M8 16h16" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M8 21.5h9" stroke="#60a5fa" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      Fixfolio
    </Link>
  );
}
