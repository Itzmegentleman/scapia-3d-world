/**
 * Scapia 3D World — Strict Theme Tokens
 * Every UI, chart, and 3D scene colour derives from this module.
 * Text contrast: use `orangeText` (#A83200) for small orange text on `paper` (#FAF8F6) to meet WCAG AA.
 */
export const TOKENS = {
  orange: '#CE3E00',
  orangeText: '#A83200', // WCAG AA small orange text on paper (#FAF8F6)
  tangerine: '#FA9052',
  peach: '#FFD2B8',
  black: '#000000',
  ink: '#121110',
  stone: '#B9B4AE',
  paper: '#FAF8F6',
  white: '#FFFFFF',
  good: '#1F9D74',
  bad: '#D7263D',
} as const;

export const ALLOWED_HEX_TOKENS = new Set<string>(Object.values(TOKENS).map((h) => h.toUpperCase()));

/**
 * Restrained natural cartographic/geospatial surface palette used strictly inside
 * procedural 3D Earth & India terrain PBR textures (oceans, relief, atmosphere, night lights).
 * Keeps UI strictly locked to TOKENS while giving photorealistic physical terrain depth.
 */
export const GEO_PALETTE = {
  spaceVoid: '#07090D',
  oceanDeep: '#0D131A',
  oceanMid: '#131C26',
  oceanShelf: '#1E2C3A',
  atmoRim: '#FA9052',
  atmoMist: '#B9B4AE',
  landLow: '#2E312E',
  landPlain: '#3B3D38',
  landPlateau: '#4D4842',
  landArid: '#635342',
  landMountain: '#6B6660',
  landSnow: '#DCE0E3',
  riverWater: '#2C4257',
  highway: '#C8A88A',
  asphalt: '#1D1F22',
  concrete: '#5E6063',
  glassDark: '#1A2430',
  glassLit: '#F3CFA8',
  buildingLight: '#9C9892',
  buildingMid: '#595754',
  buildingDark: '#2F3033',
  cityGlow: '#FFB87A',
  riskLow: '#1F9D74',
  riskMod: '#E59B2E',
  riskHigh: '#CE3E00',
  riskCrit: '#D7263D',
} as const;

/**
 * Semantic alias layer mapped strictly onto TOKENS so existing chart & 3D layers
 * remain consistent with zero off-palette hex codes.
 */
export const THEME = {
  ...TOKENS,
  // Surfaces & lines
  bg: TOKENS.paper,
  surface: TOKENS.paper,
  surface2: TOKENS.peach,
  line: 'rgba(18, 17, 16, 0.12)',
  ink2: 'rgba(18, 17, 16, 0.72)',
  ink3: 'rgba(18, 17, 16, 0.56)',
  // Brand hierarchy
  brand600: TOKENS.orange,
  brand500: TOKENS.tangerine,
  brand300: TOKENS.peach,
  brand100: TOKENS.peach,
  brand50: TOKENS.paper,
  // Semantics
  goodInk: TOKENS.good,
  warn: TOKENS.tangerine,
  warnInk: TOKENS.orangeText,
  badInk: TOKENS.bad,
  travel: TOKENS.tangerine,
  travelInk: TOKENS.orangeText,
  // 3D Stage & India Atlas matte materials
  landTop: TOKENS.white,
  landSide: TOKENS.stone,
  landCoast: TOKENS.ink,
  neighborLand: TOKENS.ink,
  neighborCoast: TOKENS.stone,
  ocean: TOKENS.ink,
  oceanMid: TOKENS.ink,
  oceanShelf: TOKENS.ink,
  oceanContour: TOKENS.stone,
  skyZenith: TOKENS.black,
  skyHorizon: TOKENS.ink,
} as const;

export function lerpColorHex(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const rr = Math.round(ar + (br - ar) * clamped);
  const rg = Math.round(ag + (bg - ag) * clamped);
  const rb = Math.round(ab + (bb - ab) * clamped);
  return `#${((1 << 24) + (rr << 16) + (rg << 8) + rb).toString(16).slice(1)}`;
}

/**
 * Primary sequential value scale: peach -> tangerine -> orange
 */
export function valueScaleColor(t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0.5) {
    return lerpColorHex(TOKENS.peach, TOKENS.tangerine, clamped * 2);
  }
  return lerpColorHex(TOKENS.tangerine, TOKENS.orange, (clamped - 0.5) * 2);
}

/**
 * Contribution margin ramp using only theme tokens (bad -> tangerine -> good)
 */
export function marginToColor(inr: number): string {
  if (inr <= 95) return TOKENS.bad;
  if (inr <= 130) return lerpColorHex(TOKENS.bad, TOKENS.tangerine, (inr - 95) / 35);
  if (inr <= 155) return lerpColorHex(TOKENS.tangerine, TOKENS.good, (inr - 130) / 25);
  return TOKENS.good;
}

/**
 * Risk ramp using only theme tokens (stone -> peach -> tangerine -> orange -> bad)
 * Always paired with height and icon encoding in UI & 3D scene.
 */
export function riskToColor(dpdPct: number): string {
  if (dpdPct <= 2.3) return lerpColorHex(TOKENS.peach, TOKENS.tangerine, Math.max(0, (dpdPct - 1.5) / 0.8));
  if (dpdPct <= 3.1) return lerpColorHex(TOKENS.tangerine, TOKENS.orange, (dpdPct - 2.3) / 0.8);
  return lerpColorHex(TOKENS.orange, TOKENS.bad, Math.min(1, (dpdPct - 3.1) / 1.3));
}

/**
 * Retention sequential scale: peach -> tangerine -> orange
 */
export function sequentialRetention(t: number): string {
  return valueScaleColor(t);
}

/**
 * Backwards-compatible alias for existing chart components.
 */
export function sequentialLavender(t: number): string {
  return valueScaleColor(t);
}
