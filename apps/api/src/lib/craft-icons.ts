/**
 * Icons an admin can give a craft (Phase 11). The key is stored in crafts.icon; the mobile app maps
 * the same keys to SF Symbols / Material Symbols (apps/mobile/src/components/onboarding/craftsman-controls.tsx).
 * Keep both lists in sync.
 */
export const CRAFT_ICON_CHOICES = {
  plumbing: "سباكة",
  bolt: "كهرباء",
  format_paint: "دهان",
  carpenter: "نجارة",
  foundation: "بناء",
  grid_view: "بلاط",
  ac_unit: "تكييف وتبريد",
  construction: "حدادة",
  window: "ألمنيوم ونوافذ",
  layers: "جبس",
  build: "صيانة أجهزة",
  cleaning_services: "تنظيف",
  yard: "بستنة",
  roofing: "أسقف وعزل",
  handyman: "أعمال عامة",
  local_shipping: "نقل",
  lock: "أقفال",
  chair: "أثاث وتنجيد",
  water_drop: "مياه وخزانات",
  solar_power: "طاقة شمسية",
  tv: "إلكترونيات",
  car_repair: "ميكانيك",
  more_horiz: "أخرى",
} as const;

export type CraftIconKey = keyof typeof CRAFT_ICON_CHOICES;

export function isCraftIconKey(value: unknown): value is CraftIconKey {
  return typeof value === "string" && Object.hasOwn(CRAFT_ICON_CHOICES, value);
}
