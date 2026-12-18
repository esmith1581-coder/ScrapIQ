import type { CommodityId, CommodityUnit, MarketScenarioId } from '../types/domain';

/** Simulated reference prices. Illustrative only, not live or historical market data. */
export const COMMODITY_BASE: Record<CommodityId, { price: number; unit: CommodityUnit; volatility: number; group: 'precious' | 'industrial' | 'battery' }> = {
  platinum: { price: 905, unit: 'EUR/ozt', volatility: 0.012, group: 'precious' },
  palladium: { price: 960, unit: 'EUR/ozt', volatility: 0.018, group: 'precious' },
  rhodium: { price: 4350, unit: 'EUR/ozt', volatility: 0.022, group: 'precious' },
  gold: { price: 2380, unit: 'EUR/ozt', volatility: 0.007, group: 'precious' },
  silver: { price: 27.5, unit: 'EUR/ozt', volatility: 0.014, group: 'precious' },
  copper: { price: 8.65, unit: 'EUR/kg', volatility: 0.01, group: 'industrial' },
  aluminium: { price: 2.28, unit: 'EUR/kg', volatility: 0.009, group: 'industrial' },
  steel: { price: 335, unit: 'EUR/t', volatility: 0.008, group: 'industrial' },
  lead: { price: 1.92, unit: 'EUR/kg', volatility: 0.009, group: 'industrial' },
  battery_nimh: { price: 1.45, unit: 'EUR/kg', volatility: 0.006, group: 'battery' },
  battery_nmc: { price: 3.1, unit: 'EUR/kg', volatility: 0.01, group: 'battery' },
  battery_lfp: { price: 0.55, unit: 'EUR/kg', volatility: 0.006, group: 'battery' },
};

export const COMMODITY_IDS = Object.keys(COMMODITY_BASE) as CommodityId[];

export const BASE_USD_PER_EUR = 1.085;

export interface MarketScenarioDef {
  id: MarketScenarioId;
  multipliers: Partial<Record<CommodityId, number>>;
  partsPriceIndex: number;
  partsSellThroughIndex: number;
}

export const MARKET_SCENARIOS: MarketScenarioDef[] = [
  { id: 'stable', multipliers: {}, partsPriceIndex: 1, partsSellThroughIndex: 1 },
  {
    id: 'precious_rally',
    multipliers: { platinum: 1.18, palladium: 1.22, rhodium: 1.25, gold: 1.08, silver: 1.1 },
    partsPriceIndex: 1,
    partsSellThroughIndex: 1,
  },
  { id: 'palladium_correction', multipliers: { palladium: 0.8 }, partsPriceIndex: 1, partsSellThroughIndex: 1 },
  {
    id: 'industrial_downturn',
    multipliers: { copper: 0.85, aluminium: 0.85, steel: 0.8, lead: 0.88 },
    partsPriceIndex: 1,
    partsSellThroughIndex: 1,
  },
  { id: 'strong_parts', multipliers: {}, partsPriceIndex: 1.15, partsSellThroughIndex: 1.15 },
  { id: 'weak_parts', multipliers: {}, partsPriceIndex: 0.82, partsSellThroughIndex: 0.8 },
];
