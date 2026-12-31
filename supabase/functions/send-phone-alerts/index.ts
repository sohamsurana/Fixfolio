import { handle } from "./handler.ts";

const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;

Deno.serve((request: Request) =>
  handle(request, {
    supabaseUrl,
    secretKey: secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    contact: Deno.env.get("SITE_URL") ?? supabaseUrl,
  }),
);
