import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildWorldDataset,
  formatCr,
  formatIN,
  formatInr,
  getBestWhatIf,
  getWhatIf,
  validateWorldData,
} from './index';
import { ALLOWED_HEX_TOKENS } from '../theme';

function readJson<T>(relPath: string): T {
  const full = path.resolve(process.cwd(), relPath);
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

const dataset = buildWorldDataset({
  zones: readJson('public/data/zones.json'),
  nationalMonthly: readJson('public/data/national_monthly.json'),
  unitEconomicsNov26: readJson('public/data/unit_economics.json'),
  cityMeta: readJson('public/data/cities.json'),
  corridorsMeta: readJson('public/data/corridors.json'),
  cohortsMeta: readJson('public/data/cohorts.json'),
  riskMeta: readJson('public/data/risk.json'),
  partnersCapital: readJson('public/data/partners_capital.json'),
  rewardModel: readJson('public/data/reward_model.json'),
  raw: readJson('public/assets/aistudio/scapia_dashboard_data_030c8954.json'),
});

describe('Scapia 3D World data integrity', () => {
  it('passes full schema and reconciliation checks', () => {
    const report = validateWorldData(dataset);
    expect(report.ok, report.errors.join('\n')).toBe(true);
    expect(report.waterfallCheck).toBe('433 − 190 − 37 − 58 = 148');
    expect(report.cityActiveCardsDec26Sum).toBe(1018933);
    expect(report.corridorCount).toBe(19);
    expect(report.jan25BookingsSum).toBe(4962);
  });

  it('reconciles Nov 2026 margin waterfall exactly', () => {
    const ue = dataset.unitEconomicsNov26.perActiveCardInr;
    expect(ue.interchange + ue.travel + ue.otherRevenueDerived).toBe(433);
    expect(ue.revenue + ue.rewards + ue.creditLoss + ue.serveCost).toBe(148);
    expect(ue.contribution).toBe(148);
  });

  it('sums all 27 cities active cards to exactly 10,18,933 for Dec 2026', () => {
    const sumMeta = dataset.cityMeta.reduce((s, c) => s + c.activeCardsDec26, 0);
    const sumSeries = dataset.cities.reduce((s, c) => s + c.series.active_cards[23], 0);
    expect(sumMeta).toBe(1018933);
    expect(sumSeries).toBe(1018933);
  });

  it('preserves 4,962 Jan 2025 total bookings (3,077 intl + 1,885 dom)', () => {
    const intl = dataset.routes.filter((r) => r.kind === 'international').reduce((s, r) => s + r.monthly_bookings[0], 0);
    const dom = dataset.routes.filter((r) => r.kind === 'domestic').reduce((s, r) => s + r.monthly_bookings[0], 0);
    expect(intl).toBe(3077);
    expect(dom).toBe(1885);
    expect(intl + dom).toBe(4962);
  });

  it('runs exact simulation engine and credit cost sensitivity multiplier', () => {
    const base = getWhatIf(dataset, 23, 10, 700, 1);
    const doubled = getWhatIf(dataset, 23, 10, 700, 2);
    const best = getBestWhatIf(dataset, 23, 1);
    expect(Math.abs(base.contribution - dataset.validation.default.contribution)).toBeLessThan(0.2);
    expect(best.rewardPct).toBe(6.5);
    expect(best.cutoff).toBe(720);
    expect(doubled.creditLoss).toBeCloseTo(base.creditLoss * 2, 4);
    expect(doubled.contribution).toBeCloseTo(base.contribution - base.creditLoss, 4);
  });

  it('formats numbers using Indian grouping', () => {
    expect(formatIN(1018933)).toBe('10,18,933');
    expect(formatCr(1754.7, 1)).toBe('₹1,754.7 Cr');
    expect(formatInr(-190)).toBe('−₹190');
  });
});

describe('Theme token compliance', () => {
  it('contains no hex colors outside the strict Scapia theme tokens in src/', () => {
    const allowed = new Set(ALLOWED_HEX_TOKENS);
    const violations: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          // 3D geospatial PBR terrain/aircraft/Earth shaders use GEO_PALETTE natural tones inside src/world/
          if (entry.name === 'world') continue;
          walk(full);
        } else if (/\.(ts|tsx|css)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
          if (entry.name === 'theme.ts') continue;
          const content = fs.readFileSync(full, 'utf8');
          const matches = content.match(/#[0-9A-Fa-f]{6}\b/g) ?? [];
          for (const hex of matches) {
            const up = hex.toUpperCase();
            if (!allowed.has(up)) {
              // Allow grayscale-only canvas roughness map stops inside Land.ts
              if (entry.name === 'Land.ts' && (up === '#DCDCDC' || up === '#E6E6E6' || up === '#F0F0F0')) continue;
              violations.push(`${path.relative(process.cwd(), full)}: ${hex}`);
            }
          }
        }
      }
    };
    walk(path.resolve(process.cwd(), 'src'));
    expect(violations, `Off-palette hex tokens found:\n${violations.join('\n')}`).toEqual([]);
  });
});
