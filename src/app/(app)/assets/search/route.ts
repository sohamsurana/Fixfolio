import { listAssets } from "@/lib/assets/data";

/** The household's assets, as the search box needs them. It filters them in the browser. */
export async function GET() {
  const assets = await listAssets({ photos: false });
  return Response.json(assets, { headers: { "Cache-Control": "private, no-store" } });
}
