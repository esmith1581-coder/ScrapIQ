/**
 * Integration boundaries. Each interface is implemented by a simulated provider for the prototype
 * and can be replaced by a production adapter without touching domain logic or UI.
 */
import type {
  CommodityId,
  ComponentCategory,
  CopilotMessage,
  CountryProfile,
  MarketScenarioId,
  MarketSnapshot,
  PartsMarketData,
  Vehicle,
} from '../types/domain';
import { DEMO_VEHICLES, findVehicleByVin, getDemoVehicle } from '../data/demo-vehicles';
import { createSnapshot, priceHistory, type ChartRange } from '../services/market-simulation';
import { partsMarketFor } from '../domain/parts-market';
import { BASE_USD_PER_EUR } from '../data/market-data';
import { answerQuestion, type CopilotContext } from '../services/copilot';
import { localAdapter, type PersistenceAdapter } from '../services/persistence';

export interface RecognitionResult {
  matched: boolean;
  profileKey: string | null;
  confidence: number;
  simulated: true;
}

/** Vehicle recognition from photographs. */
export interface VehicleRecognitionProvider {
  recognize(photos: { name: string; demoProfileKey?: string }[]): Promise<RecognitionResult>;
}

/** VIN decoding. */
export interface VinProvider {
  decode(vin: string): Promise<Vehicle | null>;
}

/** Commodity reference prices. */
export interface CommodityProvider {
  snapshot(scenario: MarketScenarioId, tick: number): MarketSnapshot;
  history(id: CommodityId, range: ChartRange, scenario: MarketScenarioId, tick: number): { t: number; price: number }[];
}

/** Currency exchange rates. */
export interface FxProvider {
  usdPerEur(): number;
}

/** Used-parts market (prices, demand, sell-through). */
export interface PartsMarketProvider {
  demand(profile: CountryProfile, make: string, model: string, category: ComponentCategory): PartsMarketData;
}

/** Component catalogue (vehicle-specific component inventory). */
export interface ComponentCatalogProvider {
  componentsFor(profileKey: string): Vehicle['components'];
}

/** Local scrap buying prices (realization). */
export interface ScrapPricingProvider {
  realization(profile: CountryProfile, material: CommodityId): number;
}

/** LLM services for Copilot. */
export interface LlmProvider {
  answer(question: string, ctx: CopilotContext): Promise<CopilotMessage>;
}

/** Persistent database services. */
export type DatabaseProvider = PersistenceAdapter;

/* ------------------------------ simulated providers ------------------------------ */

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const simulatedRecognition: VehicleRecognitionProvider = {
  async recognize(photos) {
    await delay(300);
    const key = photos.find((p) => p.demoProfileKey)?.demoProfileKey ?? null;
    const v = key ? getDemoVehicle(key) : undefined;
    return v
      ? { matched: true, profileKey: v.profileKey, confidence: v.demo.recognitionConfidence, simulated: true }
      : { matched: false, profileKey: null, confidence: 0, simulated: true };
  },
};

export const simulatedVin: VinProvider = {
  async decode(vin) {
    await delay(250);
    return findVehicleByVin(vin) ?? null;
  },
};

export const simulatedCommodities: CommodityProvider = {
  snapshot: (scenario, tick) => createSnapshot(scenario, tick),
  history: (id, range, scenario, tick) => priceHistory(id, range, scenario, tick, new Date()),
};

export const simulatedFx: FxProvider = { usdPerEur: () => BASE_USD_PER_EUR };
export const simulatedPartsMarket: PartsMarketProvider = { demand: partsMarketFor };
export const simulatedCatalog: ComponentCatalogProvider = {
  componentsFor: (k) => DEMO_VEHICLES.find((v) => v.profileKey === k)?.components ?? [],
};
export const simulatedScrapPricing: ScrapPricingProvider = { realization: (p, m) => p.realization[m] ?? 1 };
export const simulatedLlm: LlmProvider = { answer: async (q, ctx) => answerQuestion(q, ctx) };
export const localDatabase: DatabaseProvider = localAdapter;

/** VIN format check (ISO 3779 character set). */
export function isValidVin(vin: string): boolean {
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin.trim().toUpperCase());
}
