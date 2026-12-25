import { getCurrentUser } from "@/lib/auth/user";
import { todayInIndia } from "@/lib/dates";
import { collectMyData } from "@/lib/settings/export";

/** Everything saved about the signed-in person, as one JSON file. */
export async function GET(request: Request) {
  if (!(await getCurrentUser())) return Response.redirect(new URL("/login?next=/settings", request.url));
  return new Response(JSON.stringify(await collectMyData(), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="fixfolio-data-${todayInIndia()}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
