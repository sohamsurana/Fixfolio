import { NextResponse } from "next/server";
import { isUuid } from "@/lib/assets/validation";
import { getCurrentUser } from "@/lib/auth/user";
import { createClient } from "@/lib/supabase/server";

const LINK_SECONDS = 60;

/** Opens a private file through a link that stops working after a minute. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gone = () => NextResponse.redirect(new URL("/documents", request.url));
  if (!(await getCurrentUser()) || !isUuid(id)) return gone();

  const supabase = await createClient();
  // The database returns the row only to people in the household it belongs to.
  const { data } = await supabase.from("documents").select("storage_path").eq("id", id).maybeSingle();
  if (!data) return gone();
  const signed = await supabase.storage.from("documents").createSignedUrl(data.storage_path, LINK_SECONDS);
  if (signed.error) return gone();
  return NextResponse.redirect(signed.data.signedUrl, { headers: { "Cache-Control": "private, no-store" } });
}
