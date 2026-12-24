// Named category colors, tuned for the light sea-glass palette. `hex` is the
// swatch/dot color; `ink` is the darker companion safe for text, bars and
// borders on glass. Keep the `name` keys in sync with the server's DOT_COLORS
// (server/src/validation/validate.js) — any new color must be added to both,
// or the server will reject it.

export const CATEGORY_COLORS = {
  turquoise: { hex: "#2DD4BF", ink: "#0C837A", label: "Bright turquoise" },
  white: { hex: "#FFFFFF", ink: "#4A6660", label: "White" },
  pink: { hex: "#F472B6", ink: "#C22E6B", label: "Rose pink" },
  purple: { hex: "#C084FC", ink: "#7C3AED", label: "Lavender purple" },
  blue: { hex: "#60A5FA", ink: "#1D74C4", label: "Sky blue" },
  orange: { hex: "#FB923C", ink: "#C2510A", label: "Tangerine orange" },
  green: { hex: "#4ADE80", ink: "#1E874A", label: "Fresh green" },
  red: { hex: "#FB7185", ink: "#C42B4E", label: "Coral red" },
  grey: { hex: "#94A3B8", ink: "#5B716C", label: "Cool grey" },
  black: { hex: "#1D2B28", ink: "#1D2B28", label: "Soft black" },
  yellow: { hex: "#FACC15", ink: "#946A00", label: "Sunny yellow" },
  indigo: { hex: "#818CF8", ink: "#4F5FD0", label: "Periwinkle indigo" },
  violet: { hex: "#D8A0F0", ink: "#8B3F9E", label: "Orchid violet" },
  gold: { hex: "#F5B942", ink: "#9A6806", label: "Warm gold" },
  pinkwhite: { hex: "#F9D5DF", ink: "#A64A68", label: "Blush pink" },
  silver: { hex: "#D5E0DD", ink: "#5A736D", label: "Silver sage" },
  copper: { hex: "#E89A64", ink: "#9A5426", label: "Copper" },
  rosegold: { hex: "#F0A5AD", ink: "#A84B5A", label: "Rose gold" },
};

export const CATEGORY_COLOR_KEYS = Object.keys(CATEGORY_COLORS);

export function dotColorToHex(dotColor) {
  return CATEGORY_COLORS[dotColor]?.hex || CATEGORY_COLORS.turquoise.hex;
}

export function dotColorToInk(dotColor) {
  return CATEGORY_COLORS[dotColor]?.ink || CATEGORY_COLORS.turquoise.ink;
}
