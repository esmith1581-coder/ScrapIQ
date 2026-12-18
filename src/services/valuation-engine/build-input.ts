import type {
  BusinessRules,
  CountryCode,
  CountryProfile,
  MarketSnapshot,
  ScenarioOverrides,
  Supplier,
  Valuation,
  ValuationInput,
  Vehicle,
} from '../../types/domain';

export interface LiveContext {
  rules: BusinessRules;
  countries: Record<CountryCode, CountryProfile>;
  suppliers: Supplier[];
}

/** Build engine input for a vehicle with default demo component states. */
export function inputForVehicle(
  vehicle: Vehicle,
  ctx: LiveContext,
  market: MarketSnapshot,
  opts: { country?: CountryCode; supplierId?: string | null; askingPrice?: number; overrides?: ScenarioOverrides } = {},
): ValuationInput {
  const country = opts.country ?? vehicle.demo.defaultCountry;
  const supplierId = opts.supplierId === undefined ? vehicle.demo.defaultSupplierId : opts.supplierId;
  return {
    vehicle,
    componentStates: Object.fromEntries(vehicle.components.map((c) => [c.id, { condition: c.condition }])),
    market,
    assumptions: {
      country,
      countryProfile: ctx.countries[country],
      rules: ctx.rules,
      supplier: ctx.suppliers.find((s) => s.id === supplierId) ?? null,
      overrides: opts.overrides ?? {},
    },
    askingPriceEUR: opts.askingPrice ?? vehicle.demo.suggestedAskingPriceEUR,
    recognitionConfidence: vehicle.demo.recognitionConfidence,
    identityCompleteness: identityCompleteness(vehicle.demo.unverifiedFields.length),
  };
}

export const IDENTITY_FIELDS = 8;
export function identityCompleteness(unverifiedCount: number): number {
  return Math.max(0, (IDENTITY_FIELDS - unverifiedCount) / IDENTITY_FIELDS);
}

/**
 * Build engine input for a saved or draft valuation.
 * Saved valuations use their frozen assumptions; drafts follow live settings.
 */
export function inputForValuation(
  valuation: Valuation,
  vehicle: Vehicle,
  ctx: LiveContext,
  extraOverrides?: ScenarioOverrides,
): ValuationInput {
  const frozen = valuation.frozenAssumptions;
  const countryProfile = frozen?.countryProfile ?? ctx.countries[valuation.country];
  const rules = frozen?.rules ?? ctx.rules;
  const supplier = frozen ? frozen.supplier : ctx.suppliers.find((s) => s.id === valuation.supplierId) ?? null;
  const v: Vehicle = { ...vehicle, spec: { ...vehicle.spec, ...stripVin(valuation.identity) } };
  return {
    vehicle: v,
    componentStates: valuation.componentStates,
    market: valuation.market,
    assumptions: {
      country: valuation.country,
      countryProfile,
      rules,
      supplier,
      overrides: { ...valuation.overrides, ...(extraOverrides ?? {}) },
    },
    askingPriceEUR: valuation.askingPriceEUR,
    recognitionConfidence: valuation.recognitionConfidence,
    identityCompleteness: valuation.identityCompleteness,
  };
}

function stripVin<T extends { vin: string }>(o: T): Omit<T, 'vin'> {
  const { vin: _v, ...rest } = o;
  return rest;
}
