import { getMessages } from "@/i18n";
import { getCurrentUser } from "@/lib/auth/user";
import { todayInIndia } from "@/lib/dates";
import { listServiceRecords } from "@/lib/service/data";
import { serviceCsv } from "@/lib/service/export";
import { filterRecords, readServiceFilters } from "@/lib/service/filter";

/** The records on screen, with the same filters, as a file that Excel and Google Sheets can open. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!(await getCurrentUser())) return Response.redirect(new URL("/login?next=/service-history", url));
  const { app } = getMessages();
  const records = filterRecords(await listServiceRecords(), readServiceFilters(Object.fromEntries(url.searchParams)));
  const csv = serviceCsv(records, { headings: app.service.exportHeadings, types: app.serviceTypes, statuses: app.service.statuses });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="fixfolio-service-history-${todayInIndia()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
