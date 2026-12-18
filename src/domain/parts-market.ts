import type { ComponentCategory, CountryProfile, DemandLevel, PartsMarketData } from '../types/domain';
import { clamp } from './units';

/**
 * Derives synthetic used-parts market assumptions from a country profile.
 * Price and probability-of-sale effects are kept as separate, transparent factors.
 */
export function partsMarketFor(
  profile: CountryProfile,
  make: string,
  model: string,
  category: ComponentCategory,
): PartsMarketData {
  const popularity = profile.makePopularity[make] ?? 0.9;
  const categoryDemand = profile.categoryDemand[category] ?? 1;
  const score = popularity * categoryDemand;
  return {
    country: profile.code,
    make,
    model,
    category,
    demandLevel: demandLevelOf(score),
    priceFactor: round(profile.partsPriceFactor * (0.88 + 0.12 * score)),
    sellThroughFactor: round(clamp(0.55 + 0.45 * score, 0.3, 1.3)),
    daysFactor: round(profile.daysToSaleFactor / clamp(score, 0.5, 1.6)),
    source: 'simulated',
  };
}

export function demandScore(profile: CountryProfile, make: string, category: ComponentCategory): number {
  return (profile.makePopularity[make] ?? 0.9) * (profile.categoryDemand[category] ?? 1);
}

export function demandLevelOf(score: number): DemandLevel {
  if (score >= 1.25) return 'very_high';
  if (score >= 1.0) return 'high';
  if (score >= 0.75) return 'medium';
  return 'low';
}

const round = (n: number) => Math.round(n * 1000) / 1000;
