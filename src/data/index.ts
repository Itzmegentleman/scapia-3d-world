import {
  CityData,
  CityMetaRecord,
  CohortsJson,
  CorridorsJson,
  NationalMonthlyRow,
  PartnersCapitalJson,
  RawControlTowerDataset,
  RewardModelJson,
  RiskJson,
  RouteData,
  ScapiaWorldDataset,
  UnitEconomicsSnapshot,
  ZoneDef,
} from './types';
import { getBestWhatIf, getWhatIf } from './model';

export * from './types';
export * from './format';
export * from './model';

export const AIRPORT_CODES: Record<string, string> = {
  Mumbai: 'BOM',
  'Delhi NCR': 'DEL',
  Bengaluru: 'BLR',
  Hyderabad: 'HYD',
  Chennai: 'MAA',
  Pune: 'PNQ',
  Kolkata: 'CCU',
  Ahmedabad: 'AMD',
  Jaipur: 'JAI',
  Lucknow: 'LKO',
  Chandigarh: 'IXC',
  Kochi: 'COK',
  Coimbatore: 'CJB',
  Indore: 'IDR',
  Nagpur: 'NAG',
  Bhubaneswar: 'BBI',
  Surat: 'STV',
  Visakhapatnam: 'VTZ',
  Bhopal: 'BHO',
  Vadodara: 'BDQ',
  Guwahati: 'GAU',
  Patna: 'PAT',
  Ranchi: 'IXR',
  Raipur: 'RPR',
  Dehradun: 'DED',
  Thiruvananthapuram: 'TRV',
  Mangaluru: 'IXE',
  Goa: 'GOI',
  Udaipur: 'UDR',
  Madurai: 'IXM',
  Dubai: 'DXB',
  Bangkok: 'BKK',
  Singapore: 'SIN',
  'Bali (Denpasar)': 'DPS',
  London: 'LHR',
  'Kuala Lumpur': 'KUL',
  'Maldives (Malé)': 'MLE',
  Tokyo: 'HND',
  Srinagar: 'SXR',
};

export interface ValidationReport {
  ok: boolean;
  errors: string[];
  waterfallCheck: string;
  cityActiveCardsDec26Sum: number;
  corridorCount: number;
  jan25BookingsSum: number;
}

export function validateWorldData(dataset: ScapiaWorldDataset): ValidationReport {
  const errors: string[] = [];

  if (dataset.zones.length !== 6) {
    errors.push(`Expected 6 zones in zones.json, got ${dataset.zones.length}`);
  }

  if (dataset.nationalMonthly.length !== 24) {
    errors.push(`Expected 24 months in national_monthly.json, got ${dataset.nationalMonthly.length}`);
  }

  const ue = dataset.unitEconomicsNov26.perActiveCardInr;
  const computedContrib = ue.revenue + ue.rewards + ue.creditLoss + ue.serveCost;
  if (computedContrib !== 148 || ue.contribution !== 148) {
    errors.push(`Unit economics waterfall mismatch: ${ue.revenue} + (${ue.rewards}) + (${ue.creditLoss}) + (${ue.serveCost}) = ${computedContrib} (expected 148)`);
  }
  if (ue.interchange + ue.travel + ue.otherRevenueDerived !== ue.revenue) {
    errors.push(`Revenue breakdown mismatch: ${ue.interchange} + ${ue.travel} + ${ue.otherRevenueDerived} !== ${ue.revenue}`);
  }

  const dec26CitySum = dataset.cityMeta.reduce((sum, c) => sum + c.activeCardsDec26, 0);
  if (dec26CitySum !== 1018933) {
    errors.push(`cityMeta activeCardsDec26 sum is ${dec26CitySum}, expected 1018933`);
  }

  const reconciledSeriesSum = dataset.cities.reduce((sum, c) => sum + c.series.active_cards[23], 0);
  if (reconciledSeriesSum !== 1018933) {
    errors.push(`Reconciled city series Dec 2026 sum is ${reconciledSeriesSum}, expected 1018933`);
  }

  const jan25BookingsSum = dataset.routes.reduce((sum, r) => sum + r.monthly_bookings[0], 0);
  if (dataset.routes.length !== 19) {
    errors.push(`Expected 19 travel corridors, got ${dataset.routes.length}`);
  }
  if (jan25BookingsSum !== 4962) {
    errors.push(`Jan 2025 total flight bookings is ${jan25BookingsSum}, expected 4962`);
  }

  if (dataset.cohortsMeta.cohorts.length !== 7) {
    errors.push(`Expected 7 cohort vintages, got ${dataset.cohortsMeta.cohorts.length}`);
  }

  // Exact simulation model check against Nov 2026 & Dec 2026 baselines
  const def = getWhatIf(dataset, 23, 10, 700, 1);
  const best = getBestWhatIf(dataset, 23, 1);
  if (Math.abs(def.contribution - dataset.validation.default.contribution) > 0.25) {
    errors.push(`Simulation default contribution mismatch: ${def.contribution.toFixed(1)} vs ${dataset.validation.default.contribution}`);
  }
  if (best.rewardPct !== dataset.validation.best_combo.reward_pct || best.cutoff !== dataset.validation.best_combo.cutoff) {
    errors.push(`Simulation optimum mismatch: ${best.rewardPct}%/${best.cutoff}`);
  }

  return {
    ok: errors.length === 0,
    errors,
    waterfallCheck: `${ue.revenue} − ${Math.abs(ue.rewards)} − ${Math.abs(ue.creditLoss)} − ${Math.abs(ue.serveCost)} = ${computedContrib}`,
    cityActiveCardsDec26Sum: reconciledSeriesSum,
    corridorCount: dataset.routes.length,
    jan25BookingsSum,
  };
}

/**
 * Pure merge helper usable in both browser loader and Vitest unit tests.
 */
export function buildWorldDataset(params: {
  zones: ZoneDef[];
  nationalMonthly: NationalMonthlyRow[];
  unitEconomicsNov26: UnitEconomicsSnapshot;
  cityMeta: CityMetaRecord[];
  corridorsMeta: CorridorsJson;
  cohortsMeta: CohortsJson;
  riskMeta: RiskJson;
  partnersCapital: PartnersCapitalJson;
  rewardModel: RewardModelJson;
  raw: RawControlTowerDataset;
}): ScapiaWorldDataset {
  const {
    zones,
    nationalMonthly,
    unitEconomicsNov26,
    cityMeta,
    corridorsMeta,
    cohortsMeta,
    riskMeta,
    partnersCapital,
    rewardModel,
    raw,
  } = params;

  const rawCityByName = new Map(raw.cities.map((c) => [c.name, c]));
  const natDec26 = nationalMonthly[23]?.activeCards ?? raw.series.active_cards[23];

  // Reconcile the 27 cities from cities.json so active_cards at Dec 2026 sum to exact 10,18,933
  const cities: CityData[] = cityMeta.map((meta) => {
    const rawCity = rawCityByName.get(meta.name);
    const scaleFactor =
      rawCity && rawCity.series.active_cards[23] > 0
        ? meta.activeCardsDec26 / rawCity.series.active_cards[23]
        : meta.activeCardsDec26 / Math.max(1, natDec26);

    const activeCardsSeries = rawCity
      ? rawCity.series.active_cards.map((v, i) =>
          i === 23 ? meta.activeCardsDec26 : Math.round(v * scaleFactor)
        )
      : raw.series.active_cards.map((v, i) =>
          i === 23 ? meta.activeCardsDec26 : Math.round(v * scaleFactor)
        );

    const cardsSeries = rawCity
      ? rawCity.series.cards.map((v) => Math.round(v * scaleFactor))
      : raw.series.total_cards.map((v) => Math.round(v * scaleFactor));

    const spendSeries = rawCity
      ? rawCity.series.spend_cr.map((v) => Number((v * scaleFactor).toFixed(2)))
      : raw.series.monthly_card_spend_cr.map((v) => Number((v * scaleFactor).toFixed(2)));

    const newCardsSeries = rawCity
      ? rawCity.series.new_cards.map((v, i) =>
          i === 0 && meta.newCardsJan25 !== null ? meta.newCardsJan25 : Math.round(v * scaleFactor)
        )
      : raw.series.new_cards.map((v) => Math.round(v * scaleFactor));

    const contribSeries = rawCity
      ? rawCity.series.contribution_per_active_inr.map((v, i) =>
          i === 22 && meta.observedFields.includes('contribNov26') ? meta.contribNov26 : v
        )
      : raw.series.unit_economics_per_active_card.map((u) => Math.round(u.contribution * (meta.tier === 1 ? 1.03 : meta.tier === 2 ? 0.98 : 0.8)));

    const dpdSeries = rawCity
      ? rawCity.series.dpd30_pct.map((v, i) =>
          i === 22 && meta.observedFields.includes('dpd30Nov26') ? meta.dpd30Nov26 : v
        )
      : raw.series.months.map((_, i) =>
          Number(((meta.dpd30Nov26 * (0.72 + (i / 22) * 0.28))).toFixed(2))
        );

    return {
      code: meta.code,
      name: meta.name,
      lat: meta.lat,
      lon: meta.lon,
      tier: meta.tier,
      observedFields: meta.observedFields,
      activeCardsDec26Target: meta.activeCardsDec26,
      series: {
        cards: cardsSeries,
        active_cards: activeCardsSeries,
        spend_cr: spendSeries,
        contribution_per_active_inr: contribSeries,
        dpd30_pct: dpdSeries,
        new_cards: newCardsSeries,
      },
    };
  });

  // Ensure exact reconciliation at Dec 2026
  const sumDec26 = cities.reduce((s, c) => s + c.series.active_cards[23], 0);
  if (cities.length > 0 && sumDec26 !== natDec26) {
    cities[cities.length - 1].series.active_cards[23] += natDec26 - sumDec26;
  }

  // Corridors: restore all 19 routes with fares from existing repo, marking fares missing from corridors.json as estimated
  const corridorFareObserved = new Set(
    corridorsMeta.corridors
      .filter((c) => c.avgFareInr !== null)
      .map((c) => `${c.origin}-${c.destination}`)
  );

  const routes: RouteData[] = raw.routes.map((r) => {
    const originCode = AIRPORT_CODES[r.origin] ?? r.origin.slice(0, 3).toUpperCase();
    const destCode = AIRPORT_CODES[r.destination] ?? r.destination.slice(0, 3).toUpperCase();
    const key = `${originCode}-${destCode}`;
    return {
      origin: r.origin,
      originCode,
      destination: r.destination,
      destCode,
      dest_lat: r.dest_lat,
      dest_lon: r.dest_lon,
      kind: r.kind,
      avg_fare_inr: r.avg_fare_inr,
      share_of_flights: r.share_of_flights,
      monthly_bookings: r.monthly_bookings,
      fareEstimated: !corridorFareObserved.has(key),
    };
  });

  const dataset: ScapiaWorldDataset = {
    ...raw,
    zones,
    nationalMonthly,
    unitEconomicsNov26,
    cityMeta,
    corridorsMeta,
    cohortsMeta,
    riskMeta,
    partnersCapital,
    rewardModel,
    cities,
    routes,
  };

  const report = validateWorldData(dataset);
  if (!report.ok) {
    throw new Error(`Scapia 3D World dataset validation failed: ${report.errors.join('; ')}`);
  }

  return dataset;
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url} (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function loadScapiaWorldData(): Promise<ScapiaWorldDataset> {
  const [
    zones,
    nationalMonthly,
    unitEconomicsNov26,
    cityMeta,
    corridorsMeta,
    cohortsMeta,
    riskMeta,
    partnersCapital,
    rewardModel,
    raw,
  ] = await Promise.all([
    fetchJson<ZoneDef[]>('./data/zones.json'),
    fetchJson<NationalMonthlyRow[]>('./data/national_monthly.json'),
    fetchJson<UnitEconomicsSnapshot>('./data/unit_economics.json'),
    fetchJson<CityMetaRecord[]>('./data/cities.json'),
    fetchJson<CorridorsJson>('./data/corridors.json'),
    fetchJson<CohortsJson>('./data/cohorts.json'),
    fetchJson<RiskJson>('./data/risk.json'),
    fetchJson<PartnersCapitalJson>('./data/partners_capital.json'),
    fetchJson<RewardModelJson>('./data/reward_model.json'),
    fetchJson<RawControlTowerDataset>('./assets/aistudio/scapia_dashboard_data_030c8954.json'),
  ]);

  return buildWorldDataset({
    zones,
    nationalMonthly,
    unitEconomicsNov26,
    cityMeta,
    corridorsMeta,
    cohortsMeta,
    riskMeta,
    partnersCapital,
    rewardModel,
    raw,
  });
}
