import { describe, expect, it } from 'vitest';
import { DEMO_VEHICLES, getDemoVehicle } from '../data/demo-vehicles';
import { DEFAULT_RULES } from '../data/default-rules';
import { DEFAULT_COUNTRY_PROFILES } from '../data/country-profiles';
import { DEFAULT_SUPPLIERS } from '../data/suppliers';
import { createSnapshot } from '../services/market-simulation';
import { applyPolicyCeiling, computeFinancials, runValuation } from '../services/valuation-engine';
import { inputForVehicle, inputForValuation, type LiveContext } from '../services/valuation-engine/build-input';
import { freezeValuation, newValuation } from '../services/valuation-engine/valuation-factory';
import { GRAMS_PER_TROY_OUNCE, pricePerQuantityUnit } from '../domain/units';
import type { ComponentCondition, RecoveryStrategyId, ScenarioOverrides, ValuationInput, Vehicle } from '../types/domain';

const T0 = new Date('2026-06-01T09:00:00Z');
const market = createSnapshot('stable', 0, T0);
const ctx: LiveContext = { rules: DEFAULT_RULES, countries: DEFAULT_COUNTRY_PROFILES, suppliers: DEFAULT_SUPPLIERS };
const veh = (k: string) => getDemoVehicle(k)!;
const base = (k: string, o: Parameters<typeof inputForVehicle>[3] = {}) => inputForVehicle(veh(k), ctx, market, o);
const withCondition = (i: ValuationInput, type: string, condition: ComponentCondition): ValuationInput => {
  const c = i.vehicle.components.find((x) => x.type === type)!;
  return { ...i, componentStates: { ...i.componentStates, [c.id]: { condition } } };
};
const withOverrides = (i: ValuationInput, o: ScenarioOverrides): ValuationInput => ({
  ...i,
  assumptions: { ...i.assumptions, overrides: { ...i.assumptions.overrides, ...o } },
});
const strat = (i: ValuationInput, id: RecoveryStrategyId) => runValuation(i).comparison.strategies[id];

describe('financial fixture (spec section 25)', () => {
  it('reproduces the exact fixture', () => {
    const f = computeFinancials({ expectedRevenue: 1500, operatingCosts: 300, purchasePrice: 600, targetMargin: 0.2, uncertaintyReserve: 50 });
    expect(f.expectedContribution).toBe(600);
    expect(f.contributionMargin).toBeCloseTo(0.4, 10);
    expect(f.riskAdjustedContribution).toBe(550);
    expect(f.riskAdjustedMargin! * 100).toBeCloseTo(36.67, 2);
    expect(f.maxPurchasePrice).toBe(850);
    expect(f.viable).toBe(true);
  });
});

describe('valuation engine rules', () => {
  it('1. missing components generate zero value', () => {
    const i = withCondition(base('passat'), 'engine', 'missing');
    const r = runValuation(i);
    const e = r.components.find((c) => c.type === 'engine')!;
    expect(e.materialValue).toBe(0);
    expect(e.expectedPartRevenue).toBe(0);
    expect(e.hybridSelected).toBe(false);
    for (const s of Object.values(r.comparison.strategies)) expect(s.partedComponentIds).not.toContain(e.componentId);
  });

  it('2. a component is never counted as both resale and scrap revenue', () => {
    const r = runValuation(base('passat'));
    for (const s of Object.values(r.comparison.strategies)) {
      const parted = new Set(s.partedComponentIds);
      const parts = r.components.filter((c) => parted.has(c.componentId)).reduce((a, c) => a + c.expectedPartRevenue, 0);
      const kept = r.components.filter((c) => !parted.has(c.componentId)).reduce((a, c) => a + c.materialValue, 0);
      expect(s.revenue.parts).toBeCloseTo(parts, 6);
      expect(s.revenue.componentMaterials).toBeCloseTo(kept, 6);
      expect(s.revenue.total).toBeCloseTo(s.revenue.parts + s.revenue.componentMaterials + s.revenue.residual, 6);
    }
    const hybrid = r.comparison.strategies.hybrid;
    const engine = r.components.find((c) => c.type === 'engine')!;
    expect(hybrid.partedComponentIds).toContain(engine.componentId);
    const scrap = r.comparison.strategies.scrap;
    // Engine material value leaves component-material revenue when the engine is sold as a part
    expect(scrap.revenue.componentMaterials - hybrid.revenue.componentMaterials).toBeGreaterThanOrEqual(engine.materialValue - 1e-6);
  });

  it('3. higher commodity prices increase affected material revenue', () => {
    const i = base('prius');
    const r0 = runValuation(i);
    const r1 = runValuation(withOverrides(i, { commodityMultipliers: { palladium: 1.2 } }));
    const cat = (r: typeof r0) => r.components.find((c) => c.type === 'catalytic_converter')!.materialValue;
    expect(cat(r1)).toBeGreaterThan(cat(r0));
    const s0 = runValuation(withOverrides(i, { commodityMultipliers: { steel: 1.2 } })).comparison.strategies.scrap.revenue.residual;
    expect(s0).toBeGreaterThan(r0.comparison.strategies.scrap.revenue.residual);
  });

  it('4. higher labour costs reduce strategy contribution', () => {
    const i = base('bmw320d');
    for (const id of ['scrap', 'hybrid', 'partout'] as const) {
      const a = strat(i, id).financials.expectedContribution;
      const b = strat(withOverrides(i, { labourRatePerHour: 30 }), id).financials.expectedContribution;
      expect(b).toBeLessThan(a);
    }
  });

  it('5. higher target margin reduces the maximum purchase price', () => {
    const i = base('passat');
    const a = strat(i, 'hybrid').financials.maxPurchasePrice;
    const b = strat(withOverrides(i, { targetMargin: 0.3 }), 'hybrid').financials.maxPurchasePrice;
    expect(b).toBeLessThan(a);
  });

  it('6. lower sell-through reduces expected component revenue when resale exceeds fallback', () => {
    const i = base('bmw320d');
    const e0 = runValuation(i).components.find((c) => c.type === 'engine')!;
    const e1 = runValuation(withOverrides(i, { sellThroughMultiplier: 0.6 })).components.find((c) => c.type === 'engine')!;
    expect(e0.adjustedResale).toBeGreaterThan(e0.netFallback);
    expect(e1.expectedPartRevenue).toBeLessThan(e0.expectedPartRevenue);
  });

  it('7. changing country recalculates applicable prices and costs', () => {
    const lv = runValuation(base('passat', { country: 'LV' }));
    const ee = runValuation(base('passat', { country: 'EE' }));
    expect(lv.residualMaterialLines[0].localPricePerUnit).not.toBeCloseTo(ee.residualMaterialLines[0].localPricePerUnit, 6);
    expect(lv.comparison.strategies.scrap.costs.labour).not.toBeCloseTo(ee.comparison.strategies.scrap.costs.labour, 6);
    expect(lv.comparison.strategies.scrap.costs.transport).toBe(DEFAULT_COUNTRY_PROFILES.LV.transportCostEUR);
    expect(ee.comparison.strategies.scrap.costs.transport).toBe(DEFAULT_COUNTRY_PROFILES.EE.transportCostEUR);
  });

  it('8. supplier policies adjust the final purchase ceiling', () => {
    const profile = DEFAULT_COUNTRY_PROFILES.LT;
    const nemunas = DEFAULT_SUPPLIERS.find((s) => s.id === 'sup-nemunas')!;
    // 1000 x (1 - 2%) x (1 - 5%) - 50 = 881
    expect(applyPolicyCeiling(1000, profile, nemunas)).toBeCloseTo(881, 6);
    expect(applyPolicyCeiling(1000, profile, null)).toBeCloseTo(980, 6);
    expect(applyPolicyCeiling(50_000, profile, null)).toBe(profile.policy.maxPurchaseCapEUR);
    expect(applyPolicyCeiling(0, profile, nemunas)).toBe(0);
    const a = runValuation(base('sprinter', { supplierId: 'sup-private' })).recommendation;
    const b = runValuation(base('sprinter', { supplierId: 'sup-nemunas' })).recommendation;
    expect(b.policyCeiling).toBeLessThan(a.policyCeiling);
  });

  it('9. strategy recommendation changes when conditions justify it', () => {
    const i = base('passat');
    expect(runValuation(i).comparison.bestId).toBe('hybrid');
    expect(runValuation(withOverrides(i, { resalePriceMultiplier: 0.1 })).comparison.bestId).toBe('scrap');
  });

  it('10. asking prices above every eligible ceiling are not recommended', () => {
    for (const v of DEMO_VEHICLES) {
      const r0 = runValuation(base(v.profileKey));
      const maxCeiling = Math.max(...Object.values(r0.comparison.strategies).map((s) => s.policyCeiling));
      const r = runValuation(withOverrides(base(v.profileKey), { purchasePriceEUR: maxCeiling * 2 + 100 }));
      expect(['recommended', 'inspection']).not.toContain(r.recommendation.status);
    }
  });

  it('14. zero revenue does not produce invalid margins', () => {
    const f = computeFinancials({ expectedRevenue: 0, operatingCosts: 200, purchasePrice: 0, targetMargin: 0.2, uncertaintyReserve: 10 });
    expect(f.contributionMargin).toBeNull();
    expect(f.riskAdjustedMargin).toBeNull();
    expect(f.maxPurchasePrice).toBe(0);
    expect(f.viable).toBe(false);
    expect(Number.isNaN(f.expectedContribution)).toBe(false);
  });

  it('15. risk reserve is applied exactly once', () => {
    const r = runValuation(base('passat'));
    for (const s of Object.values(r.comparison.strategies)) {
      const f = s.financials;
      expect(f.expectedContribution).toBeCloseTo(f.expectedRevenue - f.operatingCosts - f.purchasePrice, 6);
      expect(f.riskAdjustedContribution).toBeCloseTo(f.expectedContribution - f.uncertaintyReserve, 6);
      expect(Math.max(0, f.expectedRevenue * (1 - f.targetMargin) - f.operatingCosts - f.uncertaintyReserve)).toBeCloseTo(f.maxPurchasePrice, 6);
      const costSum = s.costs.labour + s.costs.processing + s.costs.depollution + s.costs.storage + s.costs.transport + s.costs.salesHandling + s.costs.other;
      expect(s.costs.total).toBeCloseTo(costSum, 6);
      expect(f.uncertaintyReserve).toBeCloseTo(s.spread * DEFAULT_RULES.riskReserveMultiplier, 6);
    }
    const noReserve = runValuation(withOverrides(base('passat'), { riskReserveMultiplier: 0 })).comparison.strategies.hybrid.financials;
    expect(noReserve.riskAdjustedContribution).toBeCloseTo(noReserve.expectedContribution, 6);
  });

  it('16. units and material quantities are internally consistent', () => {
    expect(pricePerQuantityUnit(GRAMS_PER_TROY_OUNCE, 'EUR/ozt', 'g')).toBeCloseTo(1, 10);
    expect(pricePerQuantityUnit(1000, 'EUR/t', 'kg')).toBeCloseTo(1, 10);
    expect(pricePerQuantityUnit(2, 'EUR/kg', 'g')).toBeCloseTo(0.002, 10);
    const i = base('passat');
    const r = runValuation(i);
    for (const c of r.components) for (const l of c.materialLines) expect(l.value).toBeCloseTo(l.quantity * l.localPricePerUnit, 8);
    const listed = i.vehicle.components.reduce((s, c) => s + c.weightKg, 0);
    expect(r.residualWeightKg).toBeCloseTo(i.vehicle.spec.curbWeightKg - listed, 6);
    for (const v of DEMO_VEHICLES) {
      const sum = v.components.reduce((s, c) => s + c.weightKg, 0);
      expect(sum).toBeLessThan(v.spec.curbWeightKg);
      for (const c of v.components) {
        const kg = c.materials.reduce((s, m) => s + (m.unit === 'kg' ? m.quantity : m.quantity / 1000), 0);
        expect(kg).toBeLessThanOrEqual(c.weightKg + 1e-9);
      }
    }
  });

  it('17. unverified or unsafe EV battery triggers review', () => {
    const i = base('tesla3');
    const r = runValuation(i);
    expect(r.recommendation.warnings).toContain('ev_safety');
    expect(r.recommendation.checks.find((c) => c.key === 'safety')!.passed).toBe(false);
    expect(r.recommendation.status).not.toBe('recommended');
    const hv = r.components.find((c) => c.type === 'hv_battery')!;
    expect(hv.resaleEligible).toBe(false);
    const damaged = runValuation(withCondition(i, 'hv_battery', 'damaged'));
    expect(damaged.recommendation.warnings).toContain('ev_safety');
    const ok = runValuation(withCondition(i, 'hv_battery', 'good'));
    expect(ok.recommendation.warnings).not.toContain('ev_safety');
  });

  it('unverified components add uncertainty instead of being treated as present', () => {
    const i = base('passat');
    const a = runValuation(i);
    const b = runValuation(withCondition(i, 'engine', 'unverified'));
    const ea = a.components.find((c) => c.type === 'engine')!;
    const eb = b.components.find((c) => c.type === 'engine')!;
    expect(eb.uncertainty).toBeGreaterThan(ea.uncertainty);
    expect(eb.expectedPartRevenue).toBeLessThan(ea.expectedPartRevenue);
    expect(b.recommendation.confidence).toBeLessThan(a.recommendation.confidence);
  });

  it('18. all eight demo scenarios reach their intended outcome by calculation', () => {
    const outcome = (k: string) => runValuation(base(k));
    expect(DEMO_VEHICLES.length).toBeGreaterThanOrEqual(8);
    expect(outcome('passat').comparison.bestId).toBe('hybrid');
    expect(outcome('prius').comparison.bestId).toBe('scrap');
    expect(outcome('bmw320d').comparison.bestId).toBe('partout');
    expect(outcome('golf').comparison.bestId).toBe('scrap');
    expect(outcome('tesla3').recommendation.status).toBe('inspection');
    expect(['hybrid', 'partout']).toContain(outcome('sprinter').comparison.bestId);
    expect(['inspection', 'not_recommended', 'insufficient_info']).toContain(outcome('octavia_damaged').recommendation.status);
    expect(['negotiate', 'not_recommended']).toContain(outcome('astra_incomplete').recommendation.status);
    for (const v of DEMO_VEHICLES) {
      const r = outcome(v.profileKey);
      for (const s of Object.values(r.comparison.strategies)) {
        expect(Number.isFinite(s.financials.expectedContribution)).toBe(true);
        expect(s.policyCeiling).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('recommends the eligible strategy with the highest risk-adjusted contribution', () => {
    for (const v of DEMO_VEHICLES) {
      const r = runValuation(base(v.profileKey));
      const best = r.comparison.strategies[r.comparison.bestId].financials.riskAdjustedContribution;
      for (const s of Object.values(r.comparison.strategies)) if (s.eligible) expect(best).toBeGreaterThanOrEqual(s.financials.riskAdjustedContribution - 0.5);
    }
  });

  it('is deterministic', () => {
    expect(JSON.stringify(runValuation(base('sprinter')))).toBe(JSON.stringify(runValuation(base('sprinter'))));
  });
});

describe('snapshots and history', () => {
  it('11. saved valuations keep their original market snapshot and assumptions', () => {
    const v: Vehicle = veh('passat');
    const saved = freezeValuation(newValuation(v, market, { id: 'v1', now: T0 }), ctx, T0);
    const before = runValuation(inputForValuation(saved, v, ctx));
    // Market moves and settings change after saving
    const moved = createSnapshot('precious_rally', 40, new Date('2026-06-05T09:00:00Z'));
    const ctx2: LiveContext = { ...ctx, rules: { ...ctx.rules, targetMargin: 0.4 }, countries: { ...ctx.countries, LV: { ...ctx.countries.LV, labourRatePerHour: 40 } } };
    const after = runValuation(inputForValuation(saved, v, ctx2));
    expect(saved.market.id).toBe(market.id);
    expect(after.recommendation.policyCeiling).toBeCloseTo(before.recommendation.policyCeiling, 8);
    expect(moved.prices.palladium.price).not.toBe(market.prices.palladium.price);
    // A draft follows live settings
    const draft = newValuation(v, market, { id: 'v2', now: T0 });
    expect(runValuation(inputForValuation(draft, v, ctx2)).recommendation.policyCeiling).toBeLessThan(before.recommendation.policyCeiling);
  });

  it('market simulation is deterministic per scenario and tick', () => {
    const a = createSnapshot('stable', 12, T0);
    const b = createSnapshot('stable', 12, T0);
    expect(a.prices).toEqual(b.prices);
    const c = createSnapshot('palladium_correction', 12, T0);
    expect(c.prices.palladium.price / a.prices.palladium.price).toBeCloseTo(0.8, 6);
  });
});
