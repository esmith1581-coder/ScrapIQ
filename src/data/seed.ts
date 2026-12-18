import type {
  ActualRecoveryResult,
  PurchaseTransaction,
  RecoveryStrategyId,
  TransactionStatus,
  Valuation,
  VarianceReason,
} from '../types/domain';
import { DEMO_VEHICLES } from './demo-vehicles';
import { DEFAULT_RULES } from './default-rules';
import { DEFAULT_COUNTRY_PROFILES } from './country-profiles';
import { DEFAULT_SUPPLIERS } from './suppliers';
import { createSnapshot } from '../services/market-simulation';
import { runValuation } from '../services/valuation-engine';
import { inputForValuation, type LiveContext } from '../services/valuation-engine/build-input';
import { freezeValuation, newValuation } from '../services/valuation-engine/valuation-factory';
import { captureBaseline, createOffer } from '../services/transactions';

const DAY = 86400_000;

interface SeedTx {
  profile: string;
  daysAgo: number;
  status: TransactionStatus;
  offerPrice: number;
  agreed?: number;
  recovery?: (b: NonNullable<PurchaseTransaction['baseline']>) => ActualRecoveryResult;
}

function vinVariant(vin: string, n: number) {
  return vin.slice(0, -4) + String(n) + vin.slice(-3);
}

export function buildSeed(now: Date = new Date()): { valuations: Valuation[]; transactions: PurchaseTransaction[] } {
  const ctx: LiveContext = {
    rules: DEFAULT_RULES,
    countries: DEFAULT_COUNTRY_PROFILES,
    suppliers: DEFAULT_SUPPLIERS,
  };
  const valuations: Valuation[] = [];
  const transactions: PurchaseTransaction[] = [];
  let seq = 1;

  const mkValuation = (profile: string, daysAgo: number, freeze: boolean, n: number, asking?: number) => {
    const vehicle = DEMO_VEHICLES.find((v) => v.profileKey === profile)!;
    const at = new Date(now.getTime() - daysAgo * DAY);
    const market = createSnapshot('stable', 3 + Math.round(daysAgo), at);
    let v = newValuation(vehicle, market, {
      id: `val-seed-${n}`,
      now: at,
      identity: { vin: vinVariant(vehicle.vin, n) },
      method: n % 2 === 0 ? 'vin_scan' : 'photo',
      askingPrice: asking,
    });
    if (freeze) v = freezeValuation(v, ctx, at);
    return { v, vehicle, at };
  };

  const txSeeds: SeedTx[] = [
    {
      profile: 'sprinter',
      daysAgo: 46,
      status: 'accepted',
      offerPrice: 1050,
      agreed: 1050,
      recovery: (b) => actuals(b, now, 40, 6, {
        part: { engine: 1.18, transmission: 1.1, doors: 1.06, headlights: 0.95, ecu: 0.85 },
        scrapFactor: 1.03,
        residualFactor: 1.04,
        labour: 0.92,
        storage: 0.8,
        reasons: ['parts_price', 'storage_time'],
        lessons: 'Sprinter drivetrain parts sold faster and above estimate in the Lithuanian market. Control units needed coding and sold below estimate.',
      }),
    },
    {
      profile: 'golf',
      daysAgo: 38,
      status: 'accepted',
      offerPrice: 90,
      agreed: 90,
      recovery: (b) => actuals(b, now, 33, 26, {
        part: {},
        catalytic_converter: 0.62,
        scrapFactor: 0.9,
        residualFactor: 0.84,
        labour: 1.4,
        storage: 1.6,
        reasons: ['converter_assay', 'commodity_move', 'labour_overrun'],
        lessons: 'Converter assay came in well below the illustrative estimate. Steel price fell between purchase and settlement. Seized fasteners doubled converter removal time.',
      }),
    },
    { profile: 'bmw320d', daysAgo: 9, status: 'accepted', offerPrice: 1800, agreed: 1800 },
    { profile: 'passat', daysAgo: 1, status: 'offered', offerPrice: 640 },
    { profile: 'prius', daysAgo: 3, status: 'negotiating', offerPrice: 160 },
    { profile: 'astra_incomplete', daysAgo: 14, status: 'rejected', offerPrice: 40 },
  ];

  let n = 1;
  for (const s of txSeeds) {
    const { v, vehicle, at } = mkValuation(s.profile, s.daysAgo, true, n++);
    const result = runValuation(inputForValuation(v, vehicle, ctx));
    const strategyId: RecoveryStrategyId = result.comparison.bestId;
    const offer = createOffer(s.offerPrice, DEFAULT_RULES.offerValidityDays, new Date(at.getTime() + 3600_000), seq++);
    const supplierId = v.supplierId ?? 'sup-private';
    const events: PurchaseTransaction['events'] = [{ at: offer.offerDate, type: 'created' }];
    const later = (h: number) => new Date(at.getTime() + h * 3600_000).toISOString();
    if (s.status !== 'draft') events.push({ at: later(2), type: 'offered' });
    if (s.status === 'negotiating') events.push({ at: later(26), type: 'negotiating' });
    if (s.status === 'rejected') events.push({ at: later(30), type: 'rejected' });
    if (s.status === 'accepted') events.push({ at: later(20), type: 'accepted' });
    let baseline = null;
    let recovery = null;
    if (s.status === 'accepted' && s.agreed !== undefined) {
      baseline = captureBaseline(result, strategyId, s.agreed, v.market.id, new Date(later(20)));
      if (s.recovery) {
        recovery = s.recovery(baseline);
        events.push({ at: recovery.startedAt!, type: 'recovery' });
        events.push({ at: recovery.completedAt!, type: 'completed' });
      } else {
        recovery = {
          stage: 'processing',
          startedAt: later(48),
          completedAt: null,
          components: [],
          materialsRevenueEUR: 0,
          labourCostEUR: 0,
          processingCostEUR: 0,
          transportCostEUR: 0,
          storageCostEUR: 0,
          otherCostEUR: 0,
          varianceReasons: [],
          lessonsLearned: '',
        } satisfies ActualRecoveryResult;
        events.push({ at: later(48), type: 'recovery' });
      }
    }
    valuations.push({ ...v, status: s.status === 'accepted' ? 'accepted' : 'offered' });
    transactions.push({
      id: `tx-seed-${n}`,
      valuationId: v.id,
      supplierId,
      status: s.status,
      createdAt: offer.offerDate,
      updatedAt: events[events.length - 1].at,
      offer,
      agreedPriceEUR: s.agreed ?? null,
      vehicleLabel: `${v.identity.make} ${v.identity.model} ${v.identity.modelYear}`,
      baseline,
      recovery,
      events,
    });
  }

  // Valuations without transactions
  valuations.push(mkValuation('tesla3', 2, true, n++).v);
  valuations.push(mkValuation('octavia_damaged', 0.2, false, n++).v);

  valuations.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  transactions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { valuations, transactions };
}

interface ActualSpec {
  part: Partial<Record<string, number>>;
  catalytic_converter?: number;
  scrapFactor: number;
  residualFactor: number;
  labour: number;
  storage: number;
  reasons: VarianceReason[];
  lessons: string;
}

function actuals(
  b: NonNullable<PurchaseTransaction['baseline']>,
  now: Date,
  startedDaysAgo: number,
  completedDaysAgo: number,
  spec: ActualSpec,
): ActualRecoveryResult {
  const residualEstimate = b.expectedRevenue - b.componentEstimates.reduce((s, c) => s + c.estimatedRevenue, 0);
  return {
    stage: 'completed',
    startedAt: new Date(now.getTime() - startedDaysAgo * DAY).toISOString(),
    completedAt: new Date(now.getTime() - completedDaysAgo * DAY).toISOString(),
    components: b.componentEstimates.map((c) => {
      const f =
        c.type === 'catalytic_converter' && spec.catalytic_converter !== undefined
          ? spec.catalytic_converter
          : c.route === 'part'
            ? spec.part[c.type] ?? 1
            : spec.scrapFactor;
      return {
        componentId: c.componentId,
        type: c.type,
        recovered: true,
        sold: c.route === 'part',
        actualRevenueEUR: Math.round(c.estimatedRevenue * f),
      };
    }),
    materialsRevenueEUR: Math.round(residualEstimate * spec.residualFactor),
    labourCostEUR: Math.round(b.costs.labour * spec.labour),
    processingCostEUR: Math.round(b.costs.processing + b.costs.depollution),
    transportCostEUR: Math.round(b.costs.transport),
    storageCostEUR: Math.round(b.costs.storage * spec.storage),
    otherCostEUR: Math.round(b.costs.salesHandling + b.costs.other),
    varianceReasons: spec.reasons,
    lessonsLearned: spec.lessons,
  };
}
