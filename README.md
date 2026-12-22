# Scapia 3D World

Interactive 3D floating city of **six analytical districts** plus the **3D India Network Atlas**, upgraded from the Scapia Unit Economics Control Tower.

**Designed by Manoj Kumar G.**

> Simulated portfolio model for demonstration. Not official Scapia data.

---

## Districts & Views

| Zone / View | URL Hash | 3D Build | Analytics |
|---|---|---|---|
| **World overview** | `#overview` | All 6 floating matte hex islands joined by animated flows | Headline metrics, keyboard-reachable zone cards, data check summary |
| **Unit economics core** | `#economics` | Stacked-floor waterfall tower with inflows/outflows + projected ghost wireframe | 6 KPI cards with sparklines & MoM deltas, margin waterfall (`433 − 190 − 37 − 58 = 148`), revenue vs reward cost, CSV |
| **Travel and flights** | `#travel` | Mini airport, runway, ATC tower, `DXB` / `SIN` / `BKK` / `LHR` pins, animated planes | 19 corridors ranked by bookings with fare, intl vs domestic, travel fee & 6.1% take rate, CSV |
| **Cohort retention helix** | `#cohort` | 7 stacked vintage rings (arc length = months observed, colour = retention) | Separate **Spend Retention Index (M0 = 100)** heatmap & **Spend Ramp vs Mature** chart, CSV |
| **Risk forge** | `#risk` | 3 tier tower clusters (height = 30+ DPD), slow `#D7263D` pulse & octahedron icon on Tier 3 | Cumulative 90+ DPD vintage heatmap, 30+ DPD by tier, city ranking with `est.` flags, CSV |
| **Issuance and spend** | `#issuance` | Pillar field of top 8 cities (height = new cards) | New cards by city, tier share over time, merchant category mix (`as of Dec 2026`), all 27 cities table, CSV |
| **Capital and partners** | `#capital` | 3 bank buildings (`Federal Bank`, `BOBCARD`, `Axis Bank`), footprint = issuance share | Bank share, revenue / cost / net result (losses shown plainly), cash & runway, CSV |
| **Simulation lab** | `#lab` | Bottom HUD + Core solid current vs wireframe projected | Reward rate (4–12%), approval cutoff (640–760), credit loss sensitivity (0.5×–2×), Headline & Peak presets |
| **India map** | `#india` | Re-themed 3D India Atlas with 27 cities & 19 flight corridors | Integrated timeline & hub/corridor drill-down |

---

## Tech Stack

- **React 19**, **TypeScript** (strict), **Vite 8**, **Tailwind CSS v4**
- **Three.js (`0.187.0`)** with `OrbitControls` & `CSS2DRenderer` (matte extruded solids, soft directional lighting, contact shadows, no bloom/lens flare)
- **Zustand (`5.1.0`)** for synchronized state and URL hash routing
- **D3 (`7.9.2`)** & custom SVG charts
- **Vitest (`5.1.2`)** & **Playwright (`1.66.1`)**

---

## Commands

```bash
npm install
npm run dev        # Start local dev server (http://localhost:3000)
npm run typecheck  # Strict TypeScript check
npm test           # Run data reconciliation & theme token audit tests
npm run build      # Production build to dist/ (base: './' for GitHub Pages)
npm run test:e2e   # Run Playwright smoke suite & capture screenshots
```

---

## Data Rules & Reconciliation

All data loads through one typed, validated module (`src/data/`):
- **Nov 2026 waterfall:** `433 − 190 − 37 − 58 = 148` INR per active card (`168 + 174 + 91 = 433`).
- **Dec 2026 active cards:** 27 cities reconcile exactly to **`10,18,933`**.
- **Jan 2025 flight bookings:** **`4,962`** total across all 19 corridors (`3,077` international + `1,885` domestic).
- **Estimated markers:** Interpolated timeline months and city fields absent from `observedFields` display an **`est.`** badge.

---

## Theme Tokens

Strictly enforced across UI, charts, and 3D materials (verified automatically by Vitest):

`#CE3E00` (orange) · `#A83200` (WCAG-AA small orange text on paper) · `#FA9052` (tangerine) · `#FFD2B8` (peach) · `#000000` (black) · `#121110` (ink) · `#B9B4AE` (stone) · `#FAF8F6` (paper) · `#FFFFFF` (white) · `#1F9D74` (good) · `#D7263D` (bad)

---

## Accessibility & Performance

- Capped pixel ratio (`<= 2`), instanced/reused geometries, animation pauses when tab is hidden.
- Displays **real measured FPS** from `requestAnimationFrame` (never hard-coded).
- Keyboard-reachable zone cards, visible focus rings, `Esc` / **Back to world** navigation.
- Respects `prefers-reduced-motion` (stops flights, pulses, rings, and camera sweeps).
- Under `768px`, the right analytics panel converts into a responsive bottom sheet.
- Graceful **2D fallback** if WebGL is unavailable.

---

## Deployment (GitHub Pages)

Included workflow: `.github/workflows/deploy.yml` runs `typecheck`, `test`, `build`, and deploys `dist/` to GitHub Pages on push to `main`.
