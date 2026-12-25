import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

const paths = ["", "/features", "/how-it-works", "/pricing", "/about", "/contact", "/privacy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({ url: `${siteUrl}${path}` }));
}
