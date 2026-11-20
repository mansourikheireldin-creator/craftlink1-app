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
} as const;
