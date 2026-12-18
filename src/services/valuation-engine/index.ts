import type {
  BusinessRules,
  CommodityId,
  ComponentValuation,
  CostBreakdown,
  CountryProfile,
  FinancialSummary,
  HybridReason,
  MarketSnapshot,
  MaterialLine,
  MaterialQuantity,
  RecoveryStrategy,
  RecoveryStrategyId,
  StrategyComparison,
  ValuationInput,
  ValuationResult,
  VehicleComponent,
} from '../../types/domain';
import { STRATEGIES } from '../../types/domain';
import { pricePerQuantityUnit, clamp, toKg, KG_PER_TONNE } from '../../domain/units';
import { presenceOf } from '../../domain/components';
import { partsMarketFor } from '../../domain/parts-market';
import { HULK_STORAGE_UNITS } from '../../data/default-rules';
import { recommend } from '../recommendation-engine';

/* ------------------------------------------------------------------ */
/* Core financial formulas (single source of truth)                    */
/* ------------------------------------------------------------------ */

export interface FinancialInputs {
  expectedRevenue: number;
  operatingCosts: number;
  purchasePrice: number;
  targetMargin: number;
  uncertaintyReserve: number;
}

/**
 * Expected Contribution = Revenue - Operating Costs - Purchase Price
 * Risk-Adjusted Contribution = Expected Contribution - Uncertainty Reserve
 * Contribution Margin = Expected Contribution / Revenue (null when revenue <= 0)
 * Maximum Purchase Price = Revenue x (1 - Target Margin) - Operating Costs - Uncertainty Reserve (floored at 0)
 */
export function computeFinancials(i: FinancialInputs): FinancialSummary {
  const expectedContribution = i.expectedRevenue - i.operatingCosts - i.purchasePrice;
  const riskAdjustedContribution = expectedContribution - i.uncertaintyReserve;
  const hasRevenue = i.expectedRevenue > 0;
  const rawCeiling = i.expectedRevenue * (1 - i.targetMargin) - i.operatingCosts - i.uncertaintyReserve;
  return {
    expectedRevenue: i.expectedRevenue,
    operatingCosts: i.operatingCosts,
    purchasePrice: i.purchasePrice,
    uncertaintyReserve: i.uncertaintyReserve,
    expectedContribution,
    riskAdjustedContribution,
    contributionMargin: hasRevenue ? expectedContribution / i.expectedRevenue : null,
    riskAdjustedMargin: hasRevenue ? riskAdjustedContribution / i.expectedRevenue : null,
    targetMargin: i.targetMargin,
    maxPurchasePrice: Math.max(0, rawCeiling),
    viable: rawCeiling > 0,
  };
}

/** Breakeven purchase price (expected contribution = 0, before reserve). */
export function breakEvenPrice(revenue: number, costs: number): number {
  return Math.max(0, revenue - costs);
}

/* ------------------------------------------------------------------ */
/* Scenario overrides                                                  */
/* ------------------------------------------------------------------ */

interface Effective {
  market: MarketSnapshot;
  rules: BusinessRules;
  profile: CountryProfile;
  purchasePrice: number;
  resaleMultiplier: number;
  sellThroughMultiplier: number;
  storageMultiplier: number;
}

const BATTERY: CommodityId[] = ['battery_nimh', 'battery_nmc', 'battery_lfp'];

export function applyOverrides(input: ValuationInput): Effective {
  const o = input.assumptions.overrides ?? {};
  const prices = { ...input.market.prices };
  const mult: Partial<Record<CommodityId, number>> = { ...(o.commodityMultipliers ?? {}) };
  if (o.batteryValueMultiplier !== undefined) {
    for (const b of BATTERY) mult[b] = (mult[b] ?? 1) * o.batteryValueMultiplier;
  }
  for (const [id, m] of Object.entries(mult) as [CommodityId, number][]) {
    if (m !== undefined && prices[id]) prices[id] = { ...prices[id], price: prices[id].price * m };
  }
  const rules: BusinessRules = {
    ...input.assumptions.rules,
    targetMargin: o.targetMargin ?? input.assumptions.rules.targetMargin,
    riskReserveMultiplier: o.riskReserveMultiplier ?? input.assumptions.rules.riskReserveMultiplier,
  };
  const profile: CountryProfile = {
    ...input.assumptions.countryProfile,
    labourRatePerHour: o.labourRatePerHour ?? input.assumptions.countryProfile.labourRatePerHour,
    transportCostEUR: o.transportCostEUR ?? input.assumptions.countryProfile.transportCostEUR,
  };
  return {
    market: { ...input.market, prices },
    rules,
    profile,
    purchasePrice: o.purchasePriceEUR ?? input.askingPriceEUR,
    resaleMultiplier: o.resalePriceMultiplier ?? 1,
    sellThroughMultiplier: o.sellThroughMultiplier ?? 1,
    storageMultiplier: o.storageMultiplier ?? 1,
  };
}

/* ------------------------------------------------------------------ */
/* Material valuation                                                  */
/* ------------------------------------------------------------------ */

export function materialLine(
  m: MaterialQuantity,
  factor: number,
  eff: Pick<Effective, 'market' | 'rules' | 'profile'>,
  gradeFactor = 1,
): MaterialLine {
  const ref = eff.market.prices[m.material];
  const yieldF = eff.rules.recoveryYields[m.material] ?? 1;
  const quantity = m.quantity * yieldF * factor;
  const localPricePerUnit =
    pricePerQuantityUnit(ref.price, ref.unit, m.unit) * (eff.profile.realization[m.material] ?? 1) * gradeFactor;
  return {
    material: m.material,
    quantity,
    unit: m.unit,
    referencePrice: ref.price,
    referenceUnit: ref.unit,
    localPricePerUnit,
    value: quantity * localPricePerUnit,
  };
}

function componentMaterials(c: VehicleComponent, pgmOverride: ValuationInput['componentStates'][string]['pgmOverride']) {
  if (c.type !== 'catalytic_converter' || !pgmOverride) return c.materials;
  return c.materials.map((m) =>
    m.material === 'platinum' || m.material === 'palladium' || m.material === 'rhodium'
      ? { ...m, quantity: pgmOverride[m.material], unit: 'g' as const }
      : m,
  );
}

/* ------------------------------------------------------------------ */
/* Component valuation                                                 */
/* ------------------------------------------------------------------ */

interface ComponentCalc extends ComponentValuation {
  /** Part economics at full-dismantle labour efficiency. */
  partCostsFull: ComponentValuation['partCosts'];
  presentWeightKg: number;
  /** Value of the component assuming it is present (for verification weighting). */
  valueIfPresent: number;
}

function valueComponent(c: VehicleComponent, input: ValuationInput, eff: Effective): ComponentCalc {
  const state = input.componentStates[c.id];
  const condition = state?.condition ?? c.condition;
  const presence = presenceOf(condition);
  const rules = eff.rules;
  const presenceFactor = presence === 'missing' ? 0 : presence === 'unknown' ? rules.unverifiedPresenceProbability : 1;
  const materials = componentMaterials(c, state?.pgmOverride);
  const materialLines = materials.map((m) => materialLine(m, presenceFactor, eff));
  const materialValue = sum(materialLines.map((l) => l.value));
  const materialValuePresent = presenceFactor > 0 ? materialValue / presenceFactor : 0;
  const rate = eff.profile.labourRatePerHour;
  const scrapSeparateCost = c.scrapRemovalHours * rate * presenceFactor;

  const pm = partsMarketFor(eff.profile, input.vehicle.spec.make, input.vehicle.spec.model, c.category);
  const hazardBlocked = !!c.hazardous && (condition === 'unverified' || condition === 'damaged' || condition === 'nonfunctional');
  const resaleEligible = !!c.resale && condition !== 'missing' && !hazardBlocked;

  let adjustedResale = 0;
  let sellProbability = 0;
  let daysToSale = 0;
  let expectedPartRevenue = 0;
  const netFallback = materialValuePresent - c.fallbackHandlingCostEUR;
  const zeroCosts = { labour: 0, processing: 0, storage: 0, salesHandling: 0, total: 0 };
  let partCosts = zeroCosts;
  let partCostsFull = zeroCosts;

  if (resaleEligible && c.resale) {
    adjustedResale =
      c.resale.basePriceEUR *
      rules.conditionPriceFactors[condition] *
      pm.priceFactor *
      eff.market.partsPriceIndex *
      eff.resaleMultiplier;
    sellProbability = clamp(
      c.resale.baseSellThrough *
        rules.conditionSellFactors[condition] *
        pm.sellThroughFactor *
        eff.market.partsSellThroughIndex *
        eff.sellThroughMultiplier,
      0,
      0.95,
    );
    daysToSale = c.resale.baseDaysToSale * pm.daysFactor;
    expectedPartRevenue = presenceFactor * (sellProbability * adjustedResale + (1 - sellProbability) * netFallback);
    const costsAt = (labourFactor: number) => {
      const labour = c.removalHours * rate * labourFactor * presenceFactor;
      const processing = c.partProcessingCostEUR * presenceFactor;
      const storage =
        c.storageUnits * eff.profile.storagePerUnitDayEUR * eff.storageMultiplier * daysToSale * presenceFactor;
      const salesHandling =
        presenceFactor * sellProbability * (adjustedResale * rules.salesHandlingPct + rules.salesFixedPerPartEUR);
      return { labour, processing, storage, salesHandling, total: labour + processing + storage + salesHandling };
    };
    partCosts = costsAt(1);
    partCostsFull = costsAt(rules.fullDismantleLabourFactor);
  }

  const partContribution = expectedPartRevenue - partCosts.total;
  const scrapContribution = materialValue - scrapSeparateCost;
  const incremental = resaleEligible ? partContribution - scrapContribution : 0;
  const uncertainty = c.uncertainty + (presence === 'unknown' ? rules.unverifiedUncertaintyAdd : 0);
  const valueIfPresent =
    presenceFactor > 0 ? Math.max(materialValue, expectedPartRevenue) / presenceFactor : Math.max(materialValuePresent, 0);

  let hybridReason: HybridReason;
  if (condition === 'missing') hybridReason = 'missing';
  else if (!c.resale) hybridReason = 'no_market';
  else if (hazardBlocked) hybridReason = 'safety';
  else if (incremental < 0) hybridReason = 'negative_increment';
  else if (incremental < rules.hybridMinIncrementEUR) hybridReason = 'below_threshold';
  else hybridReason = 'selected_positive';

  return {
    componentId: c.id,
    type: c.type,
    category: c.category,
    condition,
    presence,
    presenceFactor,
    weightKg: c.weightKg,
    materialLines,
    materialValue,
    scrapSeparateCost,
    resaleEligible,
    adjustedResale,
    sellProbability,
    daysToSale,
    netFallback,
    expectedPartRevenue,
    partCosts,
    partCostsFull,
    partContribution,
    scrapContribution,
    incremental,
    hybridSelected: hybridReason === 'selected_positive',
    hybridReason,
    demandLevel: pm.demandLevel,
    uncertainty,
    confidence: clamp(1 - uncertainty, 0, 1),
    presentWeightKg: c.weightKg * presenceFactor,
    valueIfPresent,
  };
}

/* ------------------------------------------------------------------ */
/* Strategies                                                          */
/* ------------------------------------------------------------------ */

function residualLines(input: ValuationInput, eff: Effective, gradeFactor: number) {
  const v = input.vehicle;
  const listed = sum(v.components.map((c) => c.weightKg));
  const residualWeightKg = Math.max(0, v.spec.curbWeightKg - listed);
  const mats: MaterialQuantity[] = [
    { material: 'steel', quantity: residualWeightKg * v.residual.steelShare, unit: 'kg' },
    { material: 'aluminium', quantity: residualWeightKg * v.residual.aluminiumShare, unit: 'kg' },
    { material: 'copper', quantity: residualWeightKg * v.residual.copperShare, unit: 'kg' },
  ];
  const lines = mats.map((m) => materialLine(m, 1, eff, m.material === 'steel' ? gradeFactor : 1));
  return { residualWeightKg, lines, value: sum(lines.map((l) => l.value)) };
}

function buildStrategy(
  id: RecoveryStrategyId,
  parted: ComponentCalc[],
  comps: ComponentCalc[],
  input: ValuationInput,
  eff: Effective,
): RecoveryStrategy {
  const rules = eff.rules;
  const profile = eff.profile;
  const partedIds = new Set(parted.map((c) => c.componentId));
  const full = id === 'partout';
  const residual = residualLines(input, eff, full ? rules.strippedShellGradeFactor : 1);
  const kept = comps.filter((c) => !partedIds.has(c.componentId));

  const partsRevenue = sum(parted.map((c) => c.expectedPartRevenue));
  const componentMaterials = sum(kept.map((c) => c.materialValue));
  const revenueTotal = partsRevenue + componentMaterials + residual.value;

  const pc = (c: ComponentCalc) => (full ? c.partCostsFull : c.partCosts);
  const setup = id === 'partout' ? rules.partOutSetupEUR : id === 'hybrid' && parted.length > 0 ? rules.hybridSetupEUR : 0;
  const hulkWeightKg = residual.residualWeightKg + sum(kept.map((c) => c.presentWeightKg));
  const hvComp = comps.find((c) => c.type === 'hv_battery');
  const hulkDays = id === 'hybrid' && parted.length === 0 ? rules.hulkStorageDays.scrap : rules.hulkStorageDays[id];

  const costs: CostBreakdown = {
    labour: sum(parted.map((c) => pc(c).labour)) + sum(kept.map((c) => c.scrapSeparateCost)) + setup,
    processing: sum(parted.map((c) => pc(c).processing)) + (hulkWeightKg / KG_PER_TONNE) * profile.hulkProcessingPerTonneEUR,
    depollution: profile.depollutionCostEUR + (hvComp ? profile.hvBatteryHandlingEUR * hvComp.presenceFactor : 0),
    storage:
      sum(parted.map((c) => pc(c).storage)) +
      HULK_STORAGE_UNITS * profile.storagePerUnitDayEUR * eff.storageMultiplier * hulkDays,
    transport: input.assumptions.supplier?.transport === 'supplier_delivers' ? 0 : profile.transportCostEUR,
    salesHandling: sum(parted.map((c) => pc(c).salesHandling)),
    other: rules.otherDirectCostEUR,
    total: 0,
  };
  costs.total = costs.labour + costs.processing + costs.depollution + costs.storage + costs.transport + costs.salesHandling + costs.other;

  const spread =
    sum(parted.map((c) => Math.abs(c.expectedPartRevenue) * c.uncertainty)) +
    sum(kept.map((c) => Math.abs(c.materialValue) * c.uncertainty)) +
    residual.value * rules.residualUncertainty +
    costs.total * rules.costUncertainty;
  const reserve = spread * rules.riskReserveMultiplier;

  const financials = computeFinancials({
    expectedRevenue: revenueTotal,
    operatingCosts: costs.total,
    purchasePrice: eff.purchasePrice,
    targetMargin: rules.targetMargin,
    uncertaintyReserve: reserve,
  });

  const policyCeiling = applyPolicyCeiling(financials.maxPurchasePrice, profile, input.assumptions.supplier);
  const recoveryDays = Math.round(Math.max(hulkDays, ...parted.map((c) => c.daysToSale), 0));

  return {
    id,
    eligible: id === 'partout' ? parted.length > 0 : true,
    partedComponentIds: parted.map((c) => c.componentId),
    revenue: { parts: partsRevenue, componentMaterials, residual: residual.value, total: revenueTotal },
    costs,
    residualWeightKg: hulkWeightKg,
    spread,
    financials,
    policyCeiling,
    range: {
      low: financials.expectedContribution - spread,
      base: financials.expectedContribution,
      high: financials.expectedContribution + spread,
    },
    recoveryDays,
  };
}

/** Final policy ceiling: country deduction, supplier adjustment and fixed discount, capped by country policy. */
export function applyPolicyCeiling(
  economicCeiling: number,
  profile: CountryProfile,
  supplier: ValuationInput['assumptions']['supplier'],
): number {
  if (economicCeiling <= 0) return 0;
  let c = economicCeiling * (1 - profile.policy.ceilingDeductionPct);
  if (supplier) c = c * (1 + supplier.priceAdjustmentPct / 100) - supplier.fixedDiscountEUR;
  return clamp(c, 0, profile.policy.maxPurchaseCapEUR);
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function runValuation(input: ValuationInput): ValuationResult {
  const eff = applyOverrides(input);
  const comps = input.vehicle.components.map((c) => valueComponent(c, input, eff));

  // Hybrid selection: components with sufficient incremental contribution over scrap recovery
  let hybridParted = comps.filter((c) => c.hybridSelected);
  const hybridGain = sum(hybridParted.map((c) => c.incremental));
  if (hybridParted.length > 0 && hybridGain <= eff.rules.hybridSetupEUR) {
    for (const c of hybridParted) {
      c.hybridSelected = false;
      c.hybridReason = 'below_setup';
    }
    hybridParted = [];
  }
  const partoutParted = comps.filter((c) => c.resaleEligible);

  const strategies = {
    scrap: buildStrategy('scrap', [], comps, input, eff),
    hybrid: buildStrategy('hybrid', hybridParted, comps, input, eff),
    partout: buildStrategy('partout', partoutParted, comps, input, eff),
  };

  const ranking = [...STRATEGIES]
    .filter((s) => strategies[s].eligible)
    .sort((a, b) => {
      const d = strategies[b].financials.riskAdjustedContribution - strategies[a].financials.riskAdjustedContribution;
      if (Math.abs(d) > 0.5) return d;
      return STRATEGIES.indexOf(a) - STRATEGIES.indexOf(b); // prefer simpler strategy on ties
    });
  const comparison: StrategyComparison = { strategies, bestId: ranking[0] ?? 'scrap', ranking };
  const residual = residualLines(input, eff, 1);

  const components: ComponentValuation[] = comps.map((c) => {
    const { partCostsFull: _a, presentWeightKg: _b, valueIfPresent: _c, ...rest } = c;
    return rest;
  });

  const recommendation = recommend({
    input,
    rules: eff.rules,
    profile: eff.profile,
    comparison,
    components,
    valueIfPresent: Object.fromEntries(comps.map((c) => [c.componentId, c.valueIfPresent])),
    askingPrice: eff.purchasePrice,
  });

  return {
    components,
    residualMaterialLines: residual.lines,
    residualWeightKg: residual.residualWeightKg,
    comparison,
    recommendation,
  };
}

export function sum(arr: number[]): number {
  let s = 0;
  for (const n of arr) s += n;
  return s;
}

export { toKg };
