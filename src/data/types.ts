export type ZoneId = 'core' | 'travel' | 'retain' | 'risk' | 'capital' | 'acquire';

export type ViewId =
  | 'overview'
  | 'travel'
  | 'economics'
  | 'risk'
  | 'cohort'
  | 'issuance'
  | 'capital'
  | 'lab'
  | 'india';

export type LayoutMode = 'split' | 'focus-data' | 'stage-only';

export type CameraViewMode = 'auto' | 'top-down' | 'orbit';

export interface ZoneDef {
  id: ZoneId;
  label: string;
  position: [number, number, number];
  accent: string;
  headlineMetric: string;
  panels: string[];
  dataFiles: string[];
}

export interface NationalMonthlyRow {
  month: string;
  source: 'recording' | 'interpolated';
  activeCards: number;
  spendCr: number;
  contribPerCard: number;
  revenuePerCard: number;
  dpd30Pct: number;
  runwayMonths: number;
}

export interface UnitEconomicsSnapshot {
  asOf: string;
  perActiveCardInr: {
    revenue: number;
    interchange: number;
    travel: number;
    otherRevenueDerived: number;
    rewards: number;
    creditLoss: number;
    serveCost: number;
    contribution: number;
  };
  rewardShareOfRevenuePct: number;
  monthlyRevenueCr: number;
  monthlyNetResultCr: number;
}

export interface CityMetaRecord {
  code: string;
  name: string;
  tier: 1 | 2 | 3;
  lat: number;
  lon: number;
  activeCardsDec26: number;
  newCardsJan25: number | null;
  spendCrJan25: number | null;
  contribNov26: number;
  dpd30Nov26: number;
  observedFields: string[];
}

export interface CorridorsJson {
  asOf: string;
  totalCorridors: number;
  monthlyFlightBookings: number;
  internationalBookings: number;
  domesticBookings: number;
  travelFeePerActiveCard: number;
  marketplaceTakeRatePct: number;
  note: string;
  airports: Record<string, [number, number]>;
  corridors: {
    origin: string;
    destination: string;
    monthlyBookings: number;
    avgFareInr: number | null;
    international: boolean;
  }[];
}

export interface CohortsJson {
  metric: string;
  cohorts: {
    vintage: string;
    m0toN: number[];
  }[];
  spendRampNote: string;
}

export interface RiskJson {
  cumulative90DpdByVintagePct: {
    vintage: string;
    mob1toN: number[];
  }[];
  dpd30ByTierPct: {
    note: string;
    tier1: { month: string; value: number }[];
    tier2: { month: string; value: number }[];
    tier3: { month: string; value: number }[];
  };
}

export interface PartnersCapitalJson {
  asOf: string;
  cashCr: number;
  runwayMonths: number;
  equityRaisedCr: number;
  issuanceSharePct: Record<string, number>;
  merchantCategoryNote: string;
  merchantCategoryPctDec26: Record<string, number>;
}

export interface RewardModelJson {
  controls: {
    rewardRatePct: { min: number; max: number; step: number; default: number };
    approvalCutoff: { min: number; max: number; step: number; default: number };
  };
  note: string;
  valueCrByRateAtCutoff700: [number, number][];
  valueDeltaCrByCutoff: [number, number][];
  optimum: { rewardRatePct: number; approvalCutoff: number; valueCr: number };
  observedScenarios: {
    rate: number;
    cutoff: number;
    valueCr: number;
    contribPerCard: number;
    rewardPerCard?: number;
    paybackMonths: number;
    cacInr?: number;
    newCards12m: number;
    spendPerCardInr?: number;
  }[];
}

// Existing rich 24-month dataset structures (reused from Control Tower)
export interface UnitEconomicsPoint {
  spend: number;
  interchange: number;
  booking: number;
  finance: number;
  fees: number;
  revenue: number;
  reward: number;
  credit_loss: number;
  serve: number;
  contribution: number;
}

export interface MonthlyPnlPoint {
  month: string;
  revenue_cr: number;
  reward_cost_cr: number;
  credit_loss_cr: number;
  cost_to_serve_cr: number;
  contribution_cr: number;
  marketing_cr: number;
  people_cr: number;
  tech_other_cr: number;
  net_result_cr: number;
  funding_inflow_cr: number;
  cash_cr: number;
  runway_months: number;
}

export interface CityData {
  code: string;
  name: string;
  lat: number;
  lon: number;
  tier: 1 | 2 | 3;
  observedFields: string[];
  activeCardsDec26Target: number;
  series: {
    cards: number[];
    active_cards: number[];
    spend_cr: number[];
    contribution_per_active_inr: number[];
    dpd30_pct: number[];
    new_cards: number[];
  };
}

export interface RouteData {
  origin: string;
  originCode: string;
  destination: string;
  destCode: string;
  dest_lat: number;
  dest_lon: number;
  kind: 'international' | 'domestic';
  avg_fare_inr: number;
  share_of_flights: number;
  monthly_bookings: number[];
  fareEstimated: boolean;
}

export interface FunnelPoint {
  month: string;
  installs: number;
  applications: number;
  approved: number;
  first_spend_30d: number;
  first_travel_booking_90d: number;
  apply_rate: number;
  approval_rate: number;
  activation_rate: number;
  booking_rate: number;
}

export interface CohortRetention {
  cohort: string;
  spend_retention_index: (number | null)[];
}

export interface SpendRampCohort {
  cohort: string;
  spend_per_card_vs_mature_by_month_on_book: (number | null)[];
}

export interface InsightItem {
  id: string;
  text: string;
  metric: string;
}

export interface VintageDpd {
  cohort: string;
  cum_dpd90_pct_by_mob: (number | null)[];
}

export interface TierRisk {
  tier: 1 | 2 | 3;
  dpd30_pct: number[];
  dpd90_pct: number[];
}

export interface PartnerNetworkMix {
  month: string;
  federal_bank: number;
  bobcard: number;
  axis_bank: number;
  visa_share: number;
  rupay_share: number;
  mastercard_share: number;
}

export interface TimelineEvent {
  month: string;
  label: string;
  type: 'funding' | 'product' | 'partner';
  verified: boolean;
}

export interface WhatIfConstants {
  IC_CARD: number;
  IC_UPI: number;
  FIN_SHARE_MONTHLY: number;
  FEES_INR: number;
  TAKE_RATE: number;
  ELIG: number;
  BREAKAGE: number;
  REDEMPTION_COST_RATIO: number;
  LOSS_RATE_ANNUAL: number;
  SCAPIA_LOSS_SHARE: number;
  LTV_EFFECTIVE_MONTHS: number;
  SPEND_ELASTICITY: number;
  BOOKING_ELASTICITY: number;
  FINANCE_ELASTICITY: number;
  ACQUISITION_ELASTICITY: number;
  CAC_ELASTICITY: number;
  ADVERSE_SELECTION_PER_PP: number;
  LOSS_PER_SCORE_POINT: number;
  VOLUME_PER_SCORE_POINT: number;
  USDINR: number;
}

export interface WhatIfResult {
  rewardPct: number;
  cutoff: number;
  creditCostMult: number;
  spend: number;
  interchange: number;
  bookingRev: number;
  financeRev: number;
  feesRev: number;
  revenue: number;
  rewardCost: number;
  creditLoss: number;
  costToServe: number;
  contribution: number;
  cac: number;
  newCards12m: number;
  ltvPerNewCard: number;
  baseValueCr: number;
  cohortValueCr: number;
  valueCreated12mCr: number;
  paybackMonths: number;
}

export interface RawControlTowerDataset {
  meta: {
    title: string;
    generated: string;
    currency: string;
    usd_inr: number;
    months: string[];
    data_status: string;
    calibration: string[];
  };
  public_facts: {
    company: string;
    facts: { fact: string; source: string }[];
    note: string;
  };
  series: {
    months: string[];
    total_cards: number[];
    active_rate: number[];
    active_cards: number[];
    new_cards: number[];
    spend_per_active_inr: number[];
    booking_gmv_per_active_inr: number[];
    receivable_per_active_inr: number[];
    upi_share: number[];
    cost_to_serve_inr: number[];
    cac_inr: number[];
    headcount: number[];
    monthly_card_spend_cr: number[];
    unit_economics_per_active_card: UnitEconomicsPoint[];
  };
  monthly_pnl: MonthlyPnlPoint[];
  category_mix: {
    names: string[];
    share_by_month: number[][];
  };
  tier_share_by_month: Record<string, number>[];
  cities: {
    name: string;
    lat: number;
    lon: number;
    tier: 1 | 2 | 3;
    series: {
      cards: number[];
      active_cards: number[];
      spend_cr: number[];
      contribution_per_active_inr: number[];
      dpd30_pct: number[];
      new_cards: number[];
    };
  }[];
  routes: {
    origin: string;
    destination: string;
    dest_lat: number;
    dest_lon: number;
    kind: 'international' | 'domestic';
    avg_fare_inr: number;
    share_of_flights: number;
    monthly_bookings: number[];
  }[];
  funnel: FunnelPoint[];
  cohorts: CohortRetention[];
  spend_ramp: SpendRampCohort[];
  insights: InsightItem[];
  risk: {
    vintage_dpd90: VintageDpd[];
    by_tier: TierRisk[];
  };
  partner_network_mix: PartnerNetworkMix[];
  events: TimelineEvent[];
  whatif: {
    inputs: {
      reward_headline_pct: { min: number; max: number; step: number; default: number };
      approval_cutoff_score: { min: number; max: number; step: number; default: number };
    };
    constants: WhatIfConstants;
    series_used: string[];
    formulas: string[];
  };
  validation: {
    month: string;
    default: {
      reward_pct: number;
      cutoff: number;
      spend: number;
      revenue: number;
      reward_cost: number;
      credit_loss: number;
      contribution: number;
      cac: number;
      new_cards_12m: number;
      payback_months: number;
      value_created_12m_cr: number;
    };
    best_combo: {
      value_cr: number;
      reward_pct: number;
      cutoff: number;
    };
  };
}

export interface ScapiaWorldDataset extends Omit<RawControlTowerDataset, 'cities' | 'routes'> {
  zones: ZoneDef[];
  nationalMonthly: NationalMonthlyRow[];
  unitEconomicsNov26: UnitEconomicsSnapshot;
  cityMeta: CityMetaRecord[];
  corridorsMeta: CorridorsJson;
  cohortsMeta: CohortsJson;
  riskMeta: RiskJson;
  partnersCapital: PartnersCapitalJson;
  rewardModel: RewardModelJson;
  cities: CityData[];
  routes: RouteData[];
}

export interface CitySnapshot {
  code: string;
  name: string;
  lat: number;
  lon: number;
  tier: 1 | 2 | 3;
  cards: number;
  activeCards: number;
  spendCr: number;
  spendPerActiveInr: number;
  contributionInr: number;
  dpd30Pct: number;
  newCards: number;
  growth6mPct: number;
  agedShare: number;
  receivableShare: number;
  observedFields: string[];
}

export interface RouteSnapshot {
  index: number;
  origin: string;
  originCode: string;
  destination: string;
  destCode: string;
  originLat: number;
  originLon: number;
  destLat: number;
  destLon: number;
  kind: 'international' | 'domestic';
  avgFareInr: number;
  fareEstimated: boolean;
  shareOfFlights: number;
  bookings: number;
  shareAtMonth: number;
  monthlyBookings: number[];
}

export interface VitalSign {
  id: 'active_cards' | 'monthly_spend' | 'contribution' | 'revenue_per_card' | 'dpd30' | 'runway';
  label: string;
  value: number;
  deltaPct: number;
  isNationalFallback: boolean;
  isEstimated: boolean;
  goodDirection: 'up' | 'down';
  format: 'count' | 'cr' | 'inr' | 'pct' | 'months';
  sparkline: number[];
}

export type ChapterId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface EntityFilter {
  kind: 'city' | 'route' | 'bank' | 'tier' | 'vintage' | 'airport' | 'flight';
  value: string;
  label: string;
}

export type FlightPhase =
  | 'TAXI_OUT'
  | 'TAKEOFF'
  | 'CLIMB'
  | 'CRUISE'
  | 'DESCENT'
  | 'FINAL_APPROACH'
  | 'TOUCHDOWN'
  | 'TAXI_IN';

export interface FlightTelemetry {
  flightCode: string;
  routeIndex: number;
  origin: string;
  originCode: string;
  destination: string;
  destCode: string;
  kind: 'international' | 'domestic';
  phase: FlightPhase;
  altitudeFt: number;
  speedKt: number;
  headingDeg: number;
  bookings: number;
  avgFareInr: number;
  progress: number;
}

export interface AirportSelection {
  code: string;
  icao: string;
  name: string;
  city: string;
  elevationFt: number;
  runwayLabels: string[];
  inboundCount: number;
  outboundCount: number;
  totalBookings: number;
}
