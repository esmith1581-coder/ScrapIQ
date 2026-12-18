import type { CommodityId, CommodityPrice, MarketScenarioId, MarketSnapshot } from '../../types/domain';
import { BASE_USD_PER_EUR, COMMODITY_BASE, COMMODITY_IDS, MARKET_SCENARIOS } from '../../data/market-data';
import { gaussian, hashString, mulberry32 } from '../../utils/random';

/**
 * Deterministic simulated commodity market.
 * Same (scenario, tick) always gives the same prices. Not live data.
 */

export type ChartRange = '24h' | '7d' | '30d' | '90d' | '1y';
export const CHART_RANGES: ChartRange[] = ['24h', '7d', '30d', '90d', '1y'];

const RANGE_DEF: Record<ChartRange, { points: number; stepHours: number }> = {
  '24h': { points: 49, stepHours: 0.5 },
  '7d': { points: 85, stepHours: 2 },
  '30d': { points: 61, stepHours: 12 },
  '90d': { points: 91, stepHours: 24 },
  '1y': { points: 105, stepHours: 24 * 3.5 },
};

export function scenarioDef(id: MarketScenarioId) {
  return MARKET_SCENARIOS.find((s) => s.id === id) ?? MARKET_SCENARIOS[0];
}

const tickCache = new Map<string, number[]>();

/** Mean-reverting intraday drift factor for a commodity after `tick` live ticks. */
export function tickDrift(id: CommodityId, rawTick: number): number {
  const tick = Number.isFinite(rawTick) ? Math.max(0, Math.floor(rawTick)) : 0; // ticks are whole steps
  const key = id;
  let arr = tickCache.get(key);
  if (!arr) {
    arr = [0];
    tickCache.set(key, arr);
  }
  if (arr.length <= tick) {
    const rand = mulberry32(hashString(`tick:${id}`));
    // regenerate deterministically up to tick
    const out = [0];
    const vol = COMMODITY_BASE[id].volatility * 0.18;
    for (let k = 1; k <= tick + 200; k++) {
      out.push(out[k - 1] * 0.96 + vol * gaussian(rand));
    }
    tickCache.set(key, out);
    arr = out;
  }
  return Math.exp(arr[tick]);
}

export function currentPrice(id: CommodityId, scenario: MarketScenarioId, tick: number): number {
  const def = scenarioDef(scenario);
  return COMMODITY_BASE[id].price * (def.multipliers[id] ?? 1) * tickDrift(id, tick);
}

/** Historical series ending at the current price (deterministic). */
export function priceHistory(
  id: CommodityId,
  range: ChartRange,
  scenario: MarketScenarioId,
  tick: number,
  now: Date,
): { t: number; price: number }[] {
  const { points, stepHours } = RANGE_DEF[range];
  const rand = mulberry32(hashString(`hist:${id}:${range}`));
  const vol = COMMODITY_BASE[id].volatility * Math.sqrt(stepHours / 24) * 1.1;
  const walk: number[] = [0];
  for (let i = 1; i < points; i++) walk.push(walk[i - 1] * 0.985 + vol * gaussian(rand));
  const last = walk[points - 1];
  const end = currentPrice(id, scenario, tick);
  const def = scenarioDef(scenario);
  const shock = def.multipliers[id] ?? 1;
  // scenario shock enters over the last ~8% of the series
  const shockStart = Math.floor(points * 0.92);
  return walk.map((w, i) => {
    const pre = i < shockStart ? 1 / shock : 1 / shock + ((1 - 1 / shock) * (i - shockStart + 1)) / (points - shockStart);
    const price = end * Math.exp(w - last) * (i === points - 1 ? 1 : pre);
    return { t: now.getTime() - (points - 1 - i) * stepHours * 3600_000, price };
  });
}

export function change24h(id: CommodityId, scenario: MarketScenarioId, tick: number, now: Date): number {
  const h = priceHistory(id, '24h', scenario, tick, now);
  const first = h[0].price;
  return ((h[h.length - 1].price - first) / first) * 100;
}

export function createSnapshot(scenario: MarketScenarioId, tick: number, now: Date = new Date()): MarketSnapshot {
  const def = scenarioDef(scenario);
  const ts = now.toISOString();
  const prices = {} as Record<CommodityId, CommodityPrice>;
  for (const id of COMMODITY_IDS) {
    prices[id] = {
      id,
      price: round(currentPrice(id, scenario, tick)),
      unit: COMMODITY_BASE[id].unit,
      changePct24h: Math.round(change24h(id, scenario, tick, now) * 100) / 100,
      timestamp: ts,
      source: 'simulated',
    };
  }
  return {
    id: `mkt-${scenario}-${tick}-${now.getTime().toString(36)}`,
    takenAt: ts,
    scenario,
    prices,
    usdPerEur: round(BASE_USD_PER_EUR * Math.exp(Math.sin(tick / 9) * 0.002), 4),
    partsPriceIndex: def.partsPriceIndex,
    partsSellThroughIndex: def.partsSellThroughIndex,
    source: 'simulated',
  };
}

function round(n: number, dp = 4): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}
