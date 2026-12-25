import { Notice } from "@/components/ui/notice";
import { getMessages } from "@/i18n";
import { isSupabaseConfigured } from "@/lib/env";

/** Shows a known message from the address bar. Unknown values are ignored, never printed. */
export function AuthNotice({ code }: { code?: string | string[] }) {
  const { auth } = getMessages();
  if (!isSupabaseConfigured) return <Notice tone="info" className="mb-5">{auth.notConfigured}</Notice>;
  if (typeof code !== "string" || !Object.hasOwn(auth.notices, code)) return null;
  return (
    <Notice tone={code === "link-expired" ? "error" : "success"} className="mb-5">
      {auth.notices[code as keyof typeof auth.notices]}
    </Notice>
  );
}
