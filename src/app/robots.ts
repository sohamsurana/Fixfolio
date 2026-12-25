import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/auth/", "/invite/", "/passport/"] }, sitemap: `${siteUrl}/sitemap.xml` };
}
