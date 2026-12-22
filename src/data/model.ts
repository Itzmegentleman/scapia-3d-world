import {
  CitySnapshot,
  RouteSnapshot,
  ScapiaWorldDataset,
  UnitEconomicsPoint,
  VitalSign,
  WhatIfResult,
} from './types';

export function getBlendedDpd30(data: ScapiaWorldDataset, m: number): number {
  const share = data.tier_share_by_month[m];
  const t1 = data.risk.by_tier.find((t) => t.tier === 1)?.dpd30_pct[m] ?? 0;
  const t2 = data.risk.by_tier.find((t) => t.tier === 2)?.dpd30_pct[m] ?? 0;
  const t3 = data.risk.by_tier.find((t) => t.tier === 3)?.dpd30_pct[m] ?? 0;
  return t1 * (share['1'] ?? 0) + t2 * (share['2'] ?? 0) + t3 * (share['3'] ?? 0);
}

export function getUnitEconomics(data: ScapiaWorldDataset, m: number): UnitEconomicsPoint {
  return data.series.unit_economics_per_active_card[m];
}

/**
 * Exact simulation engine ported from Scapia Control Tower.
 * Optional `creditCostMult` (0.5x to 2.0x) scales credit loss directly and recomputes contribution/value/payback.
 */
export function getWhatIf(
  data: ScapiaWorldDataset,
  m: number,
  rewardPct: number,
  cutoff: number,
  creditCostMult = 1
): WhatIfResult {
  const k = data.whatif.constants;
  const s = data.series;

  const baseSpend = s.spend_per_active_inr[m];
  const baseBookingGmv = s.booking_gmv_per_active_inr[m];
  const baseReceivable = s.receivable_per_active_inr[m];
  const upiShare = s.upi_share[m];
  const costToServe = s.cost_to_serve_inr[m];
  const baseCac = s.cac_inr[m];
  const baseNewCards = s.new_cards[m];
  const activeCards = s.active_cards[m];
  const activeRate = s.active_rate[m];

  const x = rewardPct / 10;
  const spend = baseSpend * Math.pow(x, k.SPEND_ELASTICITY);
  const interchange = spend * ((1 - upiShare) * k.IC_CARD + upiShare * k.IC_UPI);
  const bookingRev = baseBookingGmv * Math.pow(x, k.BOOKING_ELASTICITY) * k.TAKE_RATE;
  const financeRev = baseReceivable * k.FIN_SHARE_MONTHLY * Math.pow(x, k.FINANCE_ELASTICITY);
  const feesRev = k.FEES_INR;
  const revenue = interchange + bookingRev + financeRev + feesRev;

  const rewardCost =
    spend * (rewardPct / 100) * k.ELIG * (1 - k.BREAKAGE) * k.REDEMPTION_COST_RATIO;

  const lossMult =
    (1 + k.ADVERSE_SELECTION_PER_PP * (rewardPct - 10)) *
    (1 + (700 - cutoff) * k.LOSS_PER_SCORE_POINT);

  const creditLoss =
    baseReceivable *
    (spend / baseSpend) *
    (k.LOSS_RATE_ANNUAL / 12) *
    k.SCAPIA_LOSS_SHARE *
    lossMult *
    creditCostMult;

  const contribution = revenue - rewardCost - creditLoss - costToServe;
  const cac = baseCac * Math.pow(10 / rewardPct, Math.abs(k.CAC_ELASTICITY));
  const newCards12m =
    baseNewCards *
    12 *
    Math.pow(x, k.ACQUISITION_ELASTICITY) *
    (1 + (700 - cutoff) * k.VOLUME_PER_SCORE_POINT);

  const ltvPerNewCard = activeRate * k.LTV_EFFECTIVE_MONTHS * contribution;
  const baseValueCr = (activeCards * 12 * contribution) / 1e7;
  const cohortValueCr = (newCards12m * (ltvPerNewCard - cac)) / 1e7;
  const valueCreated12mCr = baseValueCr + cohortValueCr;
  const paybackMonths = contribution > 0 ? cac / (activeRate * contribution) : 999;

  return {
    rewardPct,
    cutoff,
    creditCostMult,
    spend,
    interchange,
    bookingRev,
    financeRev,
    feesRev,
    revenue,
    rewardCost,
    creditLoss,
    costToServe,
    contribution,
    cac,
    newCards12m,
    ltvPerNewCard,
    baseValueCr,
    cohortValueCr,
    valueCreated12mCr,
    paybackMonths,
  };
}

export function getRewardCurve(
  data: ScapiaWorldDataset,
  m: number,
  cutoff: number,
  creditCostMult = 1
): WhatIfResult[] {
  const { min, max, step } = data.whatif.inputs.reward_headline_pct;
  const pts: WhatIfResult[] = [];
  for (let r = min; r <= max + 1e-6; r += step) {
    pts.push(getWhatIf(data, m, Number(r.toFixed(1)), cutoff, creditCostMult));
  }
  return pts;
}

export function getCutoffCurve(
  data: ScapiaWorldDataset,
  m: number,
  rewardPct: number,
  creditCostMult = 1
): WhatIfResult[] {
  const { min, max, step } = data.whatif.inputs.approval_cutoff_score;
  const pts: WhatIfResult[] = [];
  for (let c = min; c <= max + 1e-6; c += step) {
    pts.push(getWhatIf(data, m, rewardPct, Math.round(c), creditCostMult));
  }
  return pts;
}

export function getBestWhatIf(
  data: ScapiaWorldDataset,
  m: number,
  creditCostMult = 1
): WhatIfResult {
  const { min: rMin, max: rMax, step: rStep } = data.whatif.inputs.reward_headline_pct;
  const { min: cMin, max: cMax, step: cStep } = data.whatif.inputs.approval_cutoff_score;
  let best = getWhatIf(data, m, rMin, cMin, creditCostMult);
  for (let r = rMin; r <= rMax + 1e-6; r += rStep) {
    for (let c = cMin; c <= cMax + 1e-6; c += cStep) {
      const res = getWhatIf(data, m, Number(r.toFixed(1)), Math.round(c), creditCostMult);
      if (res.valueCreated12mCr > best.valueCreated12mCr) {
        best = res;
      }
    }
  }
  return best;
}

export function getCityAt(data: ScapiaWorldDataset, m: number): CitySnapshot[] {
  const totalActive = data.cities.reduce((sum, c) => sum + c.series.active_cards[m], 0) || 1;
  return data.cities.map((c) => {
    const cards = c.series.cards[m];
    const activeCards = c.series.active_cards[m];
    const spendCr = c.series.spend_cr[m];
    const spendPerActiveInr = activeCards > 0 ? (spendCr * 1e7) / activeCards : 0;
    const prevIdx = Math.max(0, m - 6);
    const prevCards = c.series.cards[prevIdx];
    const growth6mPct = prevCards > 0 ? ((cards - prevCards) / prevCards) * 100 : 0;
    const recent6New = c.series.new_cards
      .slice(Math.max(0, m - 5), m + 1)
      .reduce((acc, v) => acc + v, 0);
    const agedShare = Math.max(0.08, Math.min(0.92, (cards - recent6New) / Math.max(1, cards)));

    return {
      code: c.code,
      name: c.name,
      lat: c.lat,
      lon: c.lon,
      tier: c.tier,
      cards,
      activeCards,
      spendCr,
      spendPerActiveInr,
      contributionInr: c.series.contribution_per_active_inr[m],
      dpd30Pct: c.series.dpd30_pct[m],
      newCards: c.series.new_cards[m],
      growth6mPct,
      agedShare,
      receivableShare: activeCards / totalActive,
      observedFields: c.observedFields,
    };
  });
}

export function getRouteAt(data: ScapiaWorldDataset, m: number): RouteSnapshot[] {
  const totalAtMonth = data.routes.reduce((sum, r) => sum + r.monthly_bookings[m], 0);
  const cityLookup = new Map(data.cities.map((c) => [c.name, c]));
  return data.routes.map((r, index) => {
    const originCity = cityLookup.get(r.origin);
    return {
      index,
      origin: r.origin,
      originCode: r.originCode,
      destination: r.destination,
      destCode: r.destCode,
      originLat: originCity?.lat ?? 20.5,
      originLon: originCity?.lon ?? 78.9,
      destLat: r.dest_lat,
      destLon: r.dest_lon,
      kind: r.kind,
      avgFareInr: r.avg_fare_inr,
      fareEstimated: r.fareEstimated,
      shareOfFlights: r.share_of_flights,
      bookings: r.monthly_bookings[m],
      shareAtMonth: totalAtMonth > 0 ? r.monthly_bookings[m] / totalAtMonth : 0,
      monthlyBookings: r.monthly_bookings,
    };
  });
}

export function getVitalSigns(
  data: ScapiaWorldDataset,
  m: number,
  cityName: string | null
): VitalSign[] {
  const city = cityName ? data.cities.find((c) => c.name === cityName) ?? null : null;
  const prev = Math.max(0, m - 1);
  const isMonthEst = data.nationalMonthly[m]?.source === 'interpolated';

  const activeArr = city ? city.series.active_cards : data.series.active_cards;
  const spendArr = city ? city.series.spend_cr : data.series.monthly_card_spend_cr;
  const contribArr = city
    ? city.series.contribution_per_active_inr
    : data.series.unit_economics_per_active_card.map((u) => u.contribution);
  const revArr = data.series.unit_economics_per_active_card.map((u) => u.revenue);
  const dpdArr = city
    ? city.series.dpd30_pct
    : data.series.months.map((_, idx) => getBlendedDpd30(data, idx));
  const runwayArr = data.monthly_pnl.map((p) => p.runway_months);

  const build = (
    id: VitalSign['id'],
    label: string,
    arr: number[],
    isNationalFallback: boolean,
    isEstimated: boolean,
    goodDirection: 'up' | 'down',
    format: VitalSign['format']
  ): VitalSign => {
    const curr = arr[m];
    const prv = arr[prev];
    const deltaPct = prv !== 0 ? ((curr - prv) / Math.abs(prv)) * 100 : 0;
    return {
      id,
      label,
      value: curr,
      deltaPct,
      isNationalFallback,
      isEstimated,
      goodDirection,
      format,
      sparkline: arr.slice(0, m + 1),
    };
  };

  return [
    build(
      'active_cards',
      'Active cards',
      activeArr,
      false,
      isMonthEst || (Boolean(city) && !city!.observedFields.includes('activeCardsDec26')),
      'up',
      'count'
    ),
    build(
      'monthly_spend',
      'Monthly spend',
      spendArr,
      false,
      isMonthEst || (Boolean(city) && !city!.observedFields.includes('spendCrJan25')),
      'up',
      'cr'
    ),
    build(
      'contribution',
      'Contribution / active',
      contribArr,
      false,
      isMonthEst || (Boolean(city) && !city!.observedFields.includes('contribNov26')),
      'up',
      'inr'
    ),
    build('revenue_per_card', 'Revenue / active', revArr, Boolean(city), isMonthEst, 'up', 'inr'),
    build(
      'dpd30',
      '30+ DPD',
      dpdArr,
      false,
      isMonthEst || (Boolean(city) && !city!.observedFields.includes('dpd30Nov26')),
      'down',
      'pct'
    ),
    build('runway', 'Cash runway', runwayArr, Boolean(city), isMonthEst, 'up', 'months'),
  ];
}
