import type { Metadata } from "next";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { robots: { index: false } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-16 pt-8 sm:pt-20">
      <Logo className="self-start sm:self-center" />
      <div className="mt-8 sm:rounded-xl sm:border sm:bg-card sm:p-8">{children}</div>
    </main>
  );
}
