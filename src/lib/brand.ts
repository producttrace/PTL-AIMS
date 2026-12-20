/**
 * Brand colours for places CSS tokens cannot reach: generated PNG icons, the
 * web app manifest and the browser theme colour. Everything rendered in the
 * DOM uses the tokens in src/app/globals.css instead. Keep the two in step.
 */
export const BRAND_HEX = {
  red: "#E10600",
  ink: "#111114",
  white: "#FFFFFF",
  darkBackground: "#0B0B0F",
} as const;
