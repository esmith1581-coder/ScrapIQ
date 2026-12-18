import type {
  CountryCode,
  IdentificationMethod,
  MarketSnapshot,
  Valuation,
  Vehicle,
  VehicleSpecification,
} from '../../types/domain';
import { identityCompleteness, type LiveContext } from './build-input';

export function newValuation(
  vehicle: Vehicle,
  market: MarketSnapshot,
  opts: {
    id: string;
    now: Date;
    identity?: Partial<VehicleSpecification> & { vin?: string };
    method?: IdentificationMethod;
    recognitionConfidence?: number;
    unverifiedFieldCount?: number;
    country?: CountryCode;
    supplierId?: string | null;
    askingPrice?: number;
  },
): Valuation {
  const ts = opts.now.toISOString();
  return {
    id: opts.id,
    createdAt: ts,
    updatedAt: ts,
    status: 'draft',
    vehicleProfileKey: vehicle.profileKey,
    identity: { ...vehicle.spec, vin: vehicle.vin, ...(opts.identity ?? {}) },
    identificationMethod: opts.method ?? 'demo',
    recognitionConfidence: opts.recognitionConfidence ?? vehicle.demo.recognitionConfidence,
    identityCompleteness: identityCompleteness(opts.unverifiedFieldCount ?? vehicle.demo.unverifiedFields.length),
    componentStates: Object.fromEntries(vehicle.components.map((c) => [c.id, { condition: c.condition }])),
    country: opts.country ?? vehicle.demo.defaultCountry,
    supplierId: opts.supplierId === undefined ? vehicle.demo.defaultSupplierId : opts.supplierId,
    askingPriceEUR: opts.askingPrice ?? vehicle.demo.suggestedAskingPriceEUR,
    market,
    frozenAssumptions: null,
    overrides: {},
    scenarios: [],
    notes: '',
  };
}

/** Freeze assumptions on save so later settings changes never alter the saved record. */
export function freezeValuation(v: Valuation, ctx: LiveContext, now: Date): Valuation {
  const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
  return {
    ...v,
    status: v.status === 'draft' ? 'saved' : v.status,
    updatedAt: now.toISOString(),
    frozenAssumptions: {
      rules: clone(ctx.rules),
      countryProfile: clone(ctx.countries[v.country]),
      supplier: clone(ctx.suppliers.find((s) => s.id === v.supplierId) ?? null),
    },
  };
}
