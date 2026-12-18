import type {
  BusinessRules,
  ComponentValuation,
  CountryProfile,
  DecisionCheck,
  DecisionStatus,
  PurchaseRecommendation,
  StrategyComparison,
  ValuationInput,
  WarningCode,
} from '../../types/domain';
import { clamp } from '../../domain/units';

export interface RecommendArgs {
  input: ValuationInput;
  rules: BusinessRules;
  profile: CountryProfile;
  comparison: StrategyComparison;
  components: ComponentValuation[];
  valueIfPresent: Record<string, number>;
  askingPrice: number;
}

/** Indicative confidence score (0..100). Not a calibrated statistical probability. */
export function confidenceScore(args: RecommendArgs) {
  const best = args.comparison.strategies[args.comparison.bestId];
  const present = args.components.filter((c) => c.presence !== 'missing');
  const totalValue = present.reduce((s, c) => s + Math.max(0, args.valueIfPresent[c.componentId] ?? 0), 0);
  const unverifiedValue = present
    .filter((c) => c.presence === 'unknown')
    .reduce((s, c) => s + Math.max(0, args.valueIfPresent[c.componentId] ?? 0), 0);
  const factors = {
    recognition: clamp(args.input.recognitionConfidence, 0, 1),
    verification: totalValue > 0 ? clamp(1 - unverifiedValue / totalValue, 0, 1) : 0,
    completeness: clamp(args.input.identityCompleteness, 0, 1),
    certainty: best.revenue.total > 0 ? clamp(1 - best.spread / best.revenue.total, 0, 1) : 0,
  };
  const score =
    100 * (0.2 * factors.recognition + 0.4 * factors.verification + 0.15 * factors.completeness + 0.25 * factors.certainty);
  return { score: Math.round(score), factors };
}

export function recommend(args: RecommendArgs): PurchaseRecommendation {
  const { comparison, components, rules, profile, askingPrice } = args;
  const best = comparison.strategies[comparison.bestId];
  const { score, factors } = confidenceScore(args);
  const comps = args.input.vehicle.components;
  const byId = new Map(comps.map((c) => [c.id, c]));

  const evSafety = components.some((c) => {
    const def = byId.get(c.componentId);
    return !!def?.hazardous && (c.condition === 'unverified' || c.condition === 'damaged' || c.condition === 'nonfunctional');
  });
  const criticalUnverified = components.some(
    (c) => c.presence === 'unknown' && (args.valueIfPresent[c.componentId] ?? 0) >= rules.criticalVerificationValueEUR,
  );
  const cat = components.find((c) => c.type === 'catalytic_converter');
  const damagedCount = components.filter((c) => c.condition === 'damaged' || c.condition === 'nonfunctional').length;
  const missingCount = components.filter((c) => c.condition === 'missing').length;

  const economicCeiling = best.financials.maxPurchasePrice;
  const policyCeiling = best.policyCeiling;

  const warnings: WarningCode[] = [];
  if (evSafety) warnings.push('ev_safety');
  if (!best.financials.viable) warnings.push('not_viable');
  if (best.financials.viable && askingPrice > policyCeiling) warnings.push('asking_above_ceiling');
  if (criticalUnverified) warnings.push('critical_unverified');
  if (cat && cat.condition === 'missing') warnings.push('converter_missing');
  if (score < 55) warnings.push('low_confidence');
  if (damagedCount >= 4) warnings.push('severe_damage');
  if (missingCount >= 3) warnings.push('many_missing');
  if (cat && cat.condition !== 'missing') warnings.push('converter_estimate');

  const checks: DecisionCheck[] = [
    { key: 'margin', passed: best.financials.viable && askingPrice <= economicCeiling },
    { key: 'price', passed: best.financials.viable && askingPrice <= policyCeiling },
    { key: 'verification', passed: !criticalUnverified },
    { key: 'safety', passed: !evSafety },
    {
      key: 'policy',
      passed: askingPrice <= profile.policy.maxPurchaseCapEUR && askingPrice <= profile.policy.inspectionAboveEUR,
    },
  ];

  let status: DecisionStatus;
  if (!best.financials.viable) status = 'not_recommended';
  else if (score < rules.minConfidence) status = 'insufficient_info';
  else if (askingPrice > policyCeiling)
    status = askingPrice <= policyCeiling * (1 + rules.negotiationBandPct) ? 'negotiate' : 'not_recommended';
  else if (evSafety || criticalUnverified || askingPrice > profile.policy.inspectionAboveEUR) status = 'inspection';
  else status = 'recommended';

  return {
    strategyId: comparison.bestId,
    status,
    economicCeiling,
    policyCeiling,
    askingPrice,
    checks,
    warnings,
    confidence: score,
    confidenceFactors: factors,
  };
}
