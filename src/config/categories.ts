import {
  AirVent, Droplets, Heater, Laptop, Microwave, Package, Plug, Refrigerator,
  Smartphone, Sofa, Tv, WashingMachine, type LucideIcon,
} from "lucide-react";

/** Icons for asset_categories, by slug. The names live in the database for the app itself. */
export const categories: { slug: string; name: string; icon: LucideIcon }[] = [
  { slug: "air-conditioners", name: "Air conditioners", icon: AirVent },
  { slug: "refrigerators", name: "Refrigerators", icon: Refrigerator },
  { slug: "washing-machines", name: "Washing machines", icon: WashingMachine },
  { slug: "water-purifiers", name: "Water purifiers", icon: Droplets },
  { slug: "geysers", name: "Geysers", icon: Heater },
  { slug: "televisions", name: "Televisions", icon: Tv },
  { slug: "laptops", name: "Laptops", icon: Laptop },
  { slug: "smartphones", name: "Smartphones", icon: Smartphone },
  { slug: "kitchen-appliances", name: "Kitchen appliances", icon: Microwave },
  { slug: "other-electronics", name: "Other electronics", icon: Plug },
  { slug: "furniture", name: "Furniture", icon: Sofa },
  { slug: "other", name: "Other household assets", icon: Package },
];
