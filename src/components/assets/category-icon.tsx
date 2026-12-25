import { Package } from "lucide-react";
import { createElement } from "react";
import { categories } from "@/config/categories";

const icons = new Map(categories.map(({ slug, icon }) => [slug, icon]));

export function CategoryIcon({ slug, className }: { slug: string; className?: string }) {
  return createElement(icons.get(slug) ?? Package, { className, "aria-hidden": true });
}
