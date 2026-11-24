/**
 * Brand color tokens — single source of truth.
 * Read by tailwind.config.js (NativeWind classes) and imported directly where a
 * component needs a raw color value (tintColor, placeholderTextColor, gradients).
 *
 * Values come from design/design-system.png, tuned to the rendered values in
 * design/auth-ui-design.png where the two differ.
 */
export const colors = {
  brand: {
    teal: '#0A646E',
    orange: '#EE7A22',
    terracotta: '#D9734E',
    sand: '#F7F2EA',
    cream: '#FAF0E6',
  },
  ink: '#0E2F3C',
  muted: '#737B80',
  divider: '#B2B3AE',
  /** Form errors. Not in the design system yet — a muted red that sits with the warm palette. */
  danger: '#B42318',
  field: {
    DEFAULT: '#FBF4EC',
    border: '#E4DBD0',
  },
  /**
   * Onboarding palette, from the onboarding brief (design/look_for_craftman.png).
   * Kept separate so the auth screens' tuned values above stay untouched.
   */
  ob: {
    teal: '#0F5E63',
    tealSoft: '#E6F1F0',
    terracotta: '#D9734E',
    sand: '#F7F2EA',
    card: '#FFFFFF',
    text: '#1E2326',
    muted: '#8A8F98',
    border: '#ECE4D9',
    success: '#2E9F6B',
    info: '#4FC3F7',
    danger: '#D64541',
    dangerSoft: '#FDF1EF',
  },
} as const;
