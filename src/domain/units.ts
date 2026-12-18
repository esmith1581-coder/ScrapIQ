import type { CommodityUnit, QuantityUnit } from '../types/domain';

/** Grams per troy ounce. */
export const GRAMS_PER_TROY_OUNCE = 31.1035;
/** Kilograms per metric tonne. */
export const KG_PER_TONNE = 1000;
export const GRAMS_PER_KG = 1000;

/**
 * Convert a reference commodity price into EUR per material quantity unit.
 * e.g. EUR/ozt -> EUR/g, EUR/t -> EUR/kg.
 */
export function pricePerQuantityUnit(price: number, priceUnit: CommodityUnit, qtyUnit: QuantityUnit): number {
  let perGram: number;
  switch (priceUnit) {
    case 'EUR/ozt':
      perGram = price / GRAMS_PER_TROY_OUNCE;
      break;
    case 'EUR/kg':
      perGram = price / GRAMS_PER_KG;
      break;
    case 'EUR/t':
      perGram = price / (KG_PER_TONNE * GRAMS_PER_KG);
      break;
  }
  return qtyUnit === 'g' ? perGram : perGram * GRAMS_PER_KG;
}

export function toKg(quantity: number, unit: QuantityUnit): number {
  return unit === 'kg' ? quantity : quantity / GRAMS_PER_KG;
}

export function usdToEur(usd: number, usdPerEur: number): number {
  return usd / usdPerEur;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
