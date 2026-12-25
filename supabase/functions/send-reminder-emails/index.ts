import { handle } from "./handler.ts";

const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");

Deno.serve((request: Request) =>
  handle(request, {
    supabaseUrl: Deno.env.get("SUPABASE_URL")!,
    secretKey: secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    brevoKey: Deno.env.get("BREVO_API_KEY"),
    from: Deno.env.get("EMAIL_FROM"),
    siteUrl: Deno.env.get("SITE_URL"),
  }),
);
