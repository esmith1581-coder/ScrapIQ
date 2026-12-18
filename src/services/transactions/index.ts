import type {
  ActualRecoveryResult,
  CompanyProfile,
  FinancialBaseline,
  PurchaseOffer,
  PurchaseTransaction,
  RecoveryStrategyId,
  RecoveryVariance,
  Supplier,
  SupplierOfferDocument,
  Valuation,
  ValuationResult,
  VarianceReason,
} from '../../types/domain';
import { computeFinancials } from '../valuation-engine';

export const OFFER_CONDITION_KEYS = [
  'offer.cond.inspection',
  'offer.cond.documents',
  'offer.cond.components',
  'offer.cond.payment',
  'offer.cond.validity',
] as const;

/**
 * Build the supplier-facing offer document.
 * Uses an explicit whitelist: no internal valuation, margin, ceiling, reserve, score or pricing rule
 * can reach the document.
 */
export function buildSupplierOffer(
  tx: Pick<PurchaseTransaction, 'offer'>,
  valuation: Pick<Valuation, 'identity'>,
  supplier: Supplier,
  company: CompanyProfile,
): SupplierOfferDocument {
  return {
    offerNumber: tx.offer.offerNumber,
    offerDate: tx.offer.offerDate,
    validUntil: tx.offer.validUntil,
    offerPriceEUR: tx.offer.offerPriceEUR,
    currency: 'EUR',
    vehicle: {
      make: valuation.identity.make,
      model: valuation.identity.model,
      modelYear: valuation.identity.modelYear,
      vin: valuation.identity.vin,
      bodyStyle: valuation.identity.bodyStyle,
      fuelType: valuation.identity.fuelType,
    },
    supplier: {
      name: supplier.name,
      contactName: supplier.contactName,
      email: supplier.email,
      phone: supplier.phone,
      country: supplier.country,
    },
    company: {
      name: company.name,
      address: company.address,
      email: company.email,
      phone: company.phone,
      registrationNo: company.registrationNo,
    },
    conditionKeys: [...tx.offer.conditionKeys],
    customConditions: tx.offer.customConditions,
  };
}

export function createOffer(price: number, validityDays: number, now: Date, seq: number): PurchaseOffer {
  const valid = new Date(now.getTime() + validityDays * 86400_000);
  return {
    id: `offer-${now.getTime().toString(36)}-${seq}`,
    offerNumber: `SIQ-${now.getUTCFullYear()}-${String(seq).padStart(4, '0')}`,
    offerPriceEUR: Math.round(price),
    offerDate: now.toISOString(),
    validUntil: valid.toISOString(),
    conditionKeys: [...OFFER_CONDITION_KEYS],
    customConditions: '',
  };
}

/**
 * Freeze the internal financial baseline at the agreed purchase price.
 * Uses the saved valuation result for the chosen strategy; later market or settings changes do not affect it.
 */
export function captureBaseline(
  result: ValuationResult,
  strategyId: RecoveryStrategyId,
  agreedPrice: number,
  marketSnapshotId: string,
  now: Date,
): FinancialBaseline {
  const s = result.comparison.strategies[strategyId];
  const fin = computeFinancials({
    expectedRevenue: s.revenue.total,
    operatingCosts: s.costs.total,
    purchasePrice: agreedPrice,
    targetMargin: s.financials.targetMargin,
    uncertaintyReserve: s.financials.uncertaintyReserve,
  });
  const parted = new Set(s.partedComponentIds);
  return {
    capturedAt: now.toISOString(),
    strategyId,
    expectedRevenue: s.revenue.total,
    operatingCosts: s.costs.total,
    costs: { ...s.costs },
    purchasePrice: agreedPrice,
    uncertaintyReserve: s.financials.uncertaintyReserve,
    expectedContribution: fin.expectedContribution,
    contributionMargin: fin.contributionMargin,
    marketSnapshotId,
    componentEstimates: result.components
      .filter((c) => c.presence !== 'missing')
      .map((c) => ({
        componentId: c.componentId,
        type: c.type,
        route: parted.has(c.componentId) ? ('part' as const) : ('scrap' as const),
        estimatedRevenue: parted.has(c.componentId) ? c.expectedPartRevenue : c.materialValue,
      })),
  };
}

export function actualRevenue(r: ActualRecoveryResult): number {
  return r.components.reduce((s, c) => s + c.actualRevenueEUR, 0) + r.materialsRevenueEUR;
}

export function actualCosts(r: ActualRecoveryResult): number {
  return r.labourCostEUR + r.processingCostEUR + r.transportCostEUR + r.storageCostEUR + r.otherCostEUR;
}

/** Estimated (baseline) versus actual reconciliation. */
export function computeVariance(baseline: FinancialBaseline, r: ActualRecoveryResult): RecoveryVariance {
  const aRev = actualRevenue(r);
  const aCost = actualCosts(r);
  const realizedContribution = aRev - aCost - baseline.purchasePrice;
  const realizedMargin = aRev > 0 ? realizedContribution / aRev : null;
  const componentErrors = baseline.componentEstimates
    .filter((c) => r.components.some((a) => a.componentId === c.componentId))
    .map((c) => {
      const actual = r.components.find((a) => a.componentId === c.componentId)?.actualRevenueEUR ?? 0;
      return {
        componentId: c.componentId,
        type: c.type,
        estimated: c.estimatedRevenue,
        actual,
        errorPct: c.estimatedRevenue !== 0 ? (actual - c.estimatedRevenue) / c.estimatedRevenue : null,
      };
    });
  return {
    estimatedRevenue: baseline.expectedRevenue,
    actualRevenue: aRev,
    revenueVariance: aRev - baseline.expectedRevenue,
    estimatedCosts: baseline.operatingCosts,
    actualCosts: aCost,
    costVariance: aCost - baseline.operatingCosts,
    expectedContribution: baseline.expectedContribution,
    realizedContribution,
    contributionVariance: realizedContribution - baseline.expectedContribution,
    expectedMargin: baseline.contributionMargin,
    realizedMargin,
    marginVariancePts:
      realizedMargin !== null && baseline.contributionMargin !== null
        ? (realizedMargin - baseline.contributionMargin) * 100
        : null,
    componentErrors,
  };
}

export interface RuleSuggestion {
  key: string;
  params: Record<string, string | number>;
}

/**
 * Feedback loop demonstration: aggregates completed transactions into suggested rule reviews.
 * Never modifies the valuation model automatically.
 */
export function suggestRuleAdjustments(txs: PurchaseTransaction[]): {
  completed: number;
  avgRevenueErrorPct: number | null;
  avgContributionVariance: number | null;
  byType: { type: string; avgErrorPct: number; n: number }[];
  reasons: Record<VarianceReason, number>;
  suggestions: RuleSuggestion[];
} {
  const done = txs.filter((t) => t.baseline && t.recovery?.stage === 'completed');
  const reasons = {} as Record<VarianceReason, number>;
  const byType = new Map<string, { sum: number; n: number }>();
  let revErr = 0;
  let contrib = 0;
  for (const t of done) {
    const v = computeVariance(t.baseline!, t.recovery!);
    revErr += v.estimatedRevenue ? v.revenueVariance / v.estimatedRevenue : 0;
    contrib += v.contributionVariance;
    for (const r of t.recovery!.varianceReasons) reasons[r] = (reasons[r] ?? 0) + 1;
    for (const e of v.componentErrors) {
      if (e.errorPct === null) continue;
      const cur = byType.get(e.type) ?? { sum: 0, n: 0 };
      cur.sum += e.errorPct;
      cur.n += 1;
      byType.set(e.type, cur);
    }
  }
  const types = [...byType.entries()].map(([type, v]) => ({ type, avgErrorPct: (v.sum / v.n) * 100, n: v.n }));
  const suggestions: RuleSuggestion[] = [];
  for (const t of types) {
    if (Math.abs(t.avgErrorPct) >= 10) {
      suggestions.push({
        key: t.avgErrorPct < 0 ? 'analytics.suggest.lower' : 'analytics.suggest.raise',
        params: { component: t.type, pct: Math.round(Math.abs(t.avgErrorPct)), n: t.n },
      });
    }
  }
  if ((reasons.labour_overrun ?? 0) > 0) suggestions.push({ key: 'analytics.suggest.labour', params: { n: reasons.labour_overrun } });
  if (done.length < 10) suggestions.push({ key: 'analytics.suggest.sample', params: { n: done.length } });
  return {
    completed: done.length,
    avgRevenueErrorPct: done.length ? (revErr / done.length) * 100 : null,
    avgContributionVariance: done.length ? contrib / done.length : null,
    byType: types,
    reasons,
    suggestions,
  };
}
