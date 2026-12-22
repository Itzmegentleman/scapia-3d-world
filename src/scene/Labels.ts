import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { ChapterId, CitySnapshot, RouteSnapshot, formatIN } from '../data';
import { LayoutMode } from '../data/types';
import { TOKENS } from '../theme';
import { GATEWAY_PORTALS, LAND_HEIGHT, latLonToXZ } from './projection';

const CITY_IATA: Record<string, string> = {
  Bengaluru: 'BLR',
  Mumbai: 'BOM',
  Delhi: 'DEL',
  'New Delhi': 'DEL',
  Hyderabad: 'HYD',
  Chennai: 'MAA',
  Kolkata: 'CCU',
  Pune: 'PNQ',
  Ahmedabad: 'AMD',
  Jaipur: 'JAI',
  Kochi: 'COK',
  Guwahati: 'GAU',
  Lucknow: 'LKO',
  Indore: 'IDR',
  Surat: 'STV',
  Nagpur: 'NAG',
  Patna: 'PAT',
  Bhubaneswar: 'BBI',
  Chandigarh: 'IXC',
  Amritsar: 'ATQ',
  Varanasi: 'VNS',
  Coimbatore: 'CJB',
  Thiruvananthapuram: 'TRV',
  Visakhapatnam: 'VTZ',
  Ranchi: 'IXR',
  Bhopal: 'BHO',
  Jodhpur: 'JDH',
  Srinagar: 'SXR',
  Siliguri: 'IXB',
  Raipur: 'RPR',
  Goa: 'GOI',
  Vadodara: 'BDQ',
  Mysuru: 'MYQ',
  Mangaluru: 'IXE',
  Madurai: 'IXM',
  Udaipur: 'UDR',
  Dehradun: 'DED',
  Vijayawada: 'VGA',
  Tiruchirappalli: 'TRZ',
  Rajkot: 'RAJ',
  Nashik: 'ISK',
  Ludhiana: 'LUH',
  Kanpur: 'KNU',
  Agra: 'AGR',
  Jalandhar: 'JLR',
};

const PORTAL_IATA: Record<string, string> = {
  Dubai: 'DXB',
  London: 'LHR',
  Tokyo: 'HND',
  Bangkok: 'BKK',
  'Kuala Lumpur': 'KUL',
  Singapore: 'SIN',
  'Bali (Denpasar)': 'DPS',
  'Maldives (Malé)': 'MLE',
};

function getCityCode(name: string): string {
  return CITY_IATA[name] ?? name.slice(0, 3).toUpperCase();
}

function formatCalloutMetric(c: CitySnapshot, chapter: ChapterId): string {
  switch (chapter) {
    case 1:
      return `+${formatIN(c.newCards)}`;
    case 2:
    case 3:
      return `₹${c.spendCr.toFixed(1)}Cr`;
    case 4:
    case 5:
      return `₹${Math.round(c.contributionInr)}`;
    case 6:
      return `${c.dpd30Pct.toFixed(2)}%`;
    case 7:
      return `${Math.round(c.agedShare * 100)}%`;
    default:
      return `${Math.round(c.activeCards / 1000)}k`;
  }
}

interface LabelBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
}

export interface LabelsLayerHandle {
  renderer: CSS2DRenderer;
  group: THREE.Group;
  update: (
    camera: THREE.Camera,
    camDistance: number,
    width: number,
    height: number,
    layoutMode: LayoutMode,
    cities: CitySnapshot[],
    cityHeights: Map<string, number>,
    chapter: ChapterId,
    selectedCity: string | null,
    selectedRouteIndex: number | null,
    routes: RouteSnapshot[]
  ) => void;
  setSize: (width: number, height: number) => void;
  dispose: () => void;
}

export function createLabelsLayer(
  container: HTMLElement,
  initialCities: CitySnapshot[],
  onSelectPortal: (destination: string) => void
): LabelsLayerHandle {
  const renderer = new CSS2DRenderer();
  renderer.setSize(container.clientWidth || 640, container.clientHeight || 560);
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.inset = '0';
  renderer.domElement.style.pointerEvents = 'none';
  renderer.domElement.style.overflow = 'hidden';
  container.appendChild(renderer.domElement);

  const group = new THREE.Group();
  const cityObjs = new Map<
    string,
    {
      obj: CSS2DObject;
      el: HTMLDivElement;
      codeEl: HTMLSpanElement;
      cityEl: HTMLSpanElement;
      metricEl: HTMLSpanElement;
      lat: number;
      lon: number;
      tier: 1 | 2 | 3;
    }
  >();

  for (const c of initialCities) {
    const el = document.createElement('div');
    el.className = 'map-callout-tag';

    const box = document.createElement('div');
    box.className = 'map-callout-box';

    const codeEl = document.createElement('span');
    codeEl.className = 'map-callout-code';
    codeEl.textContent = getCityCode(c.name);

    const cityEl = document.createElement('span');
    cityEl.className = 'map-callout-city';
    cityEl.textContent = c.name;

    const metricEl = document.createElement('span');
    metricEl.className = 'map-callout-metric';
    metricEl.textContent = '';

    box.append(codeEl, cityEl, metricEl);

    const stem = document.createElement('div');
    stem.className = 'map-callout-stem';

    const dot = document.createElement('div');
    dot.className = 'map-callout-dot';

    el.append(box, stem, dot);

    const obj = new CSS2DObject(el);
    const [x, z] = latLonToXZ(c.lat, c.lon);
    obj.position.set(x, LAND_HEIGHT + 3, z);
    group.add(obj);

    cityObjs.set(c.name, {
      obj,
      el,
      codeEl,
      cityEl,
      metricEl,
      lat: c.lat,
      lon: c.lon,
      tier: c.tier,
    });
  }

  const portalObjs: {
    destination: string;
    obj: CSS2DObject;
    el: HTMLButtonElement;
  }[] = [];

  for (const portal of GATEWAY_PORTALS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-portal-badge';
    const iata = PORTAL_IATA[portal.destination] ?? portal.direction;
    btn.innerHTML = `<span style="color:${TOKENS.tangerine};font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:600;">${iata}</span><span>${portal.shortLabel}</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelectPortal(portal.destination);
    });
    const obj = new CSS2DObject(btn);
    const [x, z] = latLonToXZ(portal.lat, portal.lon);
    obj.position.set(x, 0.72, z);
    group.add(obj);
    portalObjs.push({ destination: portal.destination, obj, el: btn });
  }

  const vec = new THREE.Vector3();

  const update: LabelsLayerHandle['update'] = (
    camera,
    camDistance,
    width,
    height,
    layoutMode,
    cities,
    cityHeights,
    chapter,
    selectedCity,
    selectedRouteIndex,
    routes
  ) => {
    const selectedRoute = selectedRouteIndex !== null ? routes[selectedRouteIndex] ?? null : null;
    const visibleWidth =
      layoutMode === 'split'
        ? width * 0.55
        : layoutMode === 'focus-data'
          ? width * 0.38
          : width;

    // Distance-based LOD budget
    const maxAllowedTier = camDistance > 45 ? 1 : camDistance > 29 ? 2 : 3;
    const maxVisibleCount = camDistance > 45 ? 8 : camDistance > 29 ? 14 : 22;

    const scoreOf = (c: CitySnapshot): number => {
      if (c.name === selectedCity) return Number.MAX_SAFE_INTEGER;
      const tierBonus = c.tier === 1 ? 1e9 : c.tier === 2 ? 1e6 : 0;
      switch (chapter) {
        case 1:
          return tierBonus + c.newCards;
        case 2:
        case 3:
          return tierBonus + c.spendCr;
        case 6:
          return c.dpd30Pct * 1e6;
        case 7:
          return tierBonus + c.agedShare * 1e4;
        default:
          return tierBonus + c.activeCards;
      }
    };

    const ranked = [...cities].sort((a, b) => scoreOf(b) - scoreOf(a));
    const placed: LabelBox[] = [];
    let shownCount = 0;

    for (const c of ranked) {
      const entry = cityObjs.get(c.name);
      if (!entry) continue;

      const h = cityHeights.get(c.name) ?? 2.5;
      const [x, z] = latLonToXZ(c.lat, c.lon);
      entry.obj.position.set(x, LAND_HEIGHT + 0.12 + h + 0.65, z);

      const isSelected = c.name === selectedCity;
      entry.el.classList.toggle('is-selected', isSelected);

      // Update metric readout & progressive city-name LOD
      entry.metricEl.textContent = formatCalloutMetric(c, chapter);
      entry.cityEl.style.display = isSelected || c.tier === 1 || camDistance < 34 ? 'inline' : 'none';

      vec.copy(entry.obj.position).project(camera);
      const sx = (vec.x * 0.5 + 0.5) * width;
      const sy = (-vec.y * 0.5 + 0.5) * height;
      const inView =
        vec.z < 1 &&
        sx > 48 &&
        sx < visibleWidth - 46 &&
        sy > 48 &&
        sy < height - 68;

      const passesLod = isSelected || c.tier <= maxAllowedTier || chapter === 6;

      if (!inView || !passesLod || (shownCount >= maxVisibleCount && !isSelected)) {
        entry.el.style.opacity = '0';
        continue;
      }

      const showCity = isSelected || c.tier === 1 || camDistance < 34;
      const estWidth = Math.max(76, (showCity ? c.name.length * 6.5 : 0) + 92);
      const estHeight = 36;
      const box: LabelBox = {
        left: sx - estWidth * 0.5,
        right: sx + estWidth * 0.5,
        top: sy - estHeight,
        bottom: sy + 6,
      };

      const collides =
        box.left < 12 ||
        box.right > visibleWidth - 14 ||
        placed.some((p) => boxesOverlap(p, box));
      if (collides && !isSelected) {
        entry.el.style.opacity = '0';
      } else {
        entry.el.style.opacity = selectedCity && !isSelected ? '0.42' : '1';
        placed.push(box);
        shownCount += 1;
      }
    }

    // Gateway portal markers (cull if obscured by control panel)
    for (const p of portalObjs) {
      vec.copy(p.obj.position).project(camera);
      const sx = (vec.x * 0.5 + 0.5) * width;
      const sy = (-vec.y * 0.5 + 0.5) * height;
      const inOpenStage =
        vec.z < 1 &&
        sx > 28 &&
        sx < visibleWidth - 36 &&
        sy > 36 &&
        sy < height - 60;

      const isSelectedDest = selectedRoute?.destination === p.destination;
      const connectsSelectedCity =
        Boolean(selectedCity) &&
        routes.some((r) => r.origin === selectedCity && r.destination === p.destination);

      p.el.classList.toggle('is-active', isSelectedDest || connectsSelectedCity);
      if (!inOpenStage) {
        p.el.style.opacity = '0';
        p.el.style.pointerEvents = 'none';
      } else {
        p.el.style.pointerEvents = 'auto';
        if (chapter === 3 || isSelectedDest || connectsSelectedCity) {
          p.el.style.opacity = '1';
        } else if (chapter === 0) {
          p.el.style.opacity = '0.86';
        } else {
          p.el.style.opacity = '0.42';
        }
      }
    }
  };

  return {
    renderer,
    group,
    update,
    setSize: (w, h) => renderer.setSize(w, h),
    dispose: () => {
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
