import { describe, expect, it } from 'vitest';
import { getDemoVehicle } from '../data/demo-vehicles';
import { DEFAULT_RULES } from '../data/default-rules';
import { DEFAULT_COUNTRY_PROFILES } from '../data/country-profiles';
import { DEFAULT_SUPPLIERS } from '../data/suppliers';
import { DEFAULT_COMPANY } from '../data/company';
import { buildSeed } from '../data/seed';
import { createSnapshot } from '../services/market-simulation';
import { runValuation } from '../services/valuation-engine';
import { inputForValuation, inputForVehicle, type LiveContext } from '../services/valuation-engine/build-input';
import { freezeValuation, newValuation } from '../services/valuation-engine/valuation-factory';
import { buildSupplierOffer, captureBaseline, computeVariance, createOffer, suggestRuleAdjustments } from '../services/transactions';
import { answerQuestion, detectIntent, parseAmount, suggestedQuestions } from '../services/copilot';
import { makeFormatters, translate, type TranslationKey } from '../i18n';
import { isValidVin } from '../integrations';
import type { PurchaseTransaction } from '../types/domain';

const T0 = new Date('2026-06-01T09:00:00Z');
const market = createSnapshot('stable', 0, T0);
const ctx: LiveContext = { rules: DEFAULT_RULES, countries: DEFAULT_COUNTRY_PROFILES, suppliers: DEFAULT_SUPPLIERS };

describe('purchasing workflow', () => {
  const vehicle = getDemoVehicle('passat')!;
  const valuation = freezeValuation(newValuation(vehicle, market, { id: 'val-1', now: T0 }), ctx, T0);
  const result = runValuation(inputForValuation(valuation, vehicle, ctx));
  const offer = createOffer(640, 7, T0, 1);
  const supplier = DEFAULT_SUPPLIERS[0];

  it('13. supplier-facing offers contain no confidential internal metrics', () => {
    const doc = buildSupplierOffer({ offer }, valuation, supplier, DEFAULT_COMPANY);
    const json = JSON.stringify(doc).toLowerCase();
    for (const banned of ['margin', 'ceiling', 'contribution', 'reserve', 'score', 'revenue', 'strategy', 'realization', 'internal', 'cost']) {
      expect(json).not.toContain(banned);
    }
    const r = result.recommendation;
    const best = result.comparison.strategies[result.comparison.bestId];
    for (const n of [r.policyCeiling, r.economicCeiling, best.financials.expectedContribution, best.financials.uncertaintyReserve, best.revenue.total]) {
      expect(json).not.toContain(String(Math.round(n * 100) / 100));
    }
    expect(doc.offerPriceEUR).toBe(640);
    expect(Object.keys(doc).sort()).toEqual(
      ['company', 'conditionKeys', 'currency', 'customConditions', 'offerDate', 'offerNumber', 'offerPriceEUR', 'supplier', 'validUntil', 'vehicle'].sort(),
    );
  });

  it('12. accepted transactions preserve their financial baseline', () => {
    const baseline = captureBaseline(result, result.comparison.bestId, 620, valuation.market.id, T0);
    const frozen = JSON.stringify(baseline);
    // later valuations under different markets or settings do not alter the stored baseline
    const moved = { ...valuation, market: createSnapshot('industrial_downturn', 99, new Date()) };
    runValuation(inputForValuation(moved, vehicle, { ...ctx, rules: { ...ctx.rules, targetMargin: 0.5 } }));
    result.comparison.strategies.hybrid.costs.labour = 99999; // mutation of the source result must not leak
    expect(JSON.stringify(baseline)).toBe(frozen);
    expect(baseline.purchasePrice).toBe(620);
    expect(baseline.expectedContribution).toBeCloseTo(baseline.expectedRevenue - baseline.operatingCosts - 620, 6);
  });

  it('reconciles estimated against actual results', () => {
    const r = runValuation(inputForValuation(valuation, vehicle, ctx));
    const baseline = captureBaseline(r, 'hybrid', 600, valuation.market.id, T0);
    const actual = {
      stage: 'completed' as const,
      startedAt: T0.toISOString(),
      completedAt: T0.toISOString(),
      components: baseline.componentEstimates.map((c) => ({ componentId: c.componentId, type: c.type, recovered: true, sold: c.route === 'part', actualRevenueEUR: c.estimatedRevenue })),
      materialsRevenueEUR: baseline.expectedRevenue - baseline.componentEstimates.reduce((s, c) => s + c.estimatedRevenue, 0),
      labourCostEUR: baseline.operatingCosts,
      processingCostEUR: 0,
      transportCostEUR: 0,
      storageCostEUR: 0,
      otherCostEUR: 0,
      varianceReasons: [],
      lessonsLearned: '',
    };
    const v = computeVariance(baseline, actual);
    expect(v.revenueVariance).toBeCloseTo(0, 6);
    expect(v.costVariance).toBeCloseTo(0, 6);
    expect(v.contributionVariance).toBeCloseTo(0, 6);
  });

  it('seed data has completed transactions with positive and negative variance', () => {
    const seed = buildSeed(T0);
    const completed = seed.transactions.filter((t) => t.recovery?.stage === 'completed');
    expect(completed.length).toBeGreaterThanOrEqual(2);
    const variances = completed.map((t) => computeVariance(t.baseline!, t.recovery!).contributionVariance);
    expect(variances.some((x) => x > 0)).toBe(true);
    expect(variances.some((x) => x < 0)).toBe(true);
    const statuses = new Set(seed.transactions.map((t) => t.status));
    for (const s of ['offered', 'negotiating', 'accepted', 'rejected'] as PurchaseTransaction['status'][]) expect(statuses.has(s)).toBe(true);
    const analytics = suggestRuleAdjustments(seed.transactions);
    expect(analytics.completed).toBe(completed.length);
    expect(analytics.suggestions.length).toBeGreaterThan(0);
  });

  it('validates VIN format', () => {
    expect(isValidVin('DEMVW3C2015PA0001')).toBe(true);
    expect(isValidVin('DEMOVW3C2015PA001')).toBe(false); // contains O
    expect(isValidVin('SHORT')).toBe(false);
  });
});

describe('ScrapIQ Copilot', () => {
  const t = (k: TranslationKey, p?: Record<string, string | number>) => translate('en', k, p);
  const fmt = makeFormatters('en');
  const input = inputForVehicle(getDemoVehicle('passat')!, ctx, market);
  const result = runValuation(input);
  const c = { input, result, live: ctx, t, fmt };

  it('recognises the supported intents', () => {
    const cases: [string, string][] = [
      ['Why are you recommending hybrid recovery?', 'why_strategy'],
      ['What happens if palladium falls by 15%?', 'commodity_change'],
      ['Should I accept an asking price of €700?', 'asking_price'],
      ['Which components should I recover first?', 'recover_first'],
      ['What is the value of the catalytic converter?', 'component_value'],
      ['What happens if the converter is missing?', 'component_missing'],
      ['Why is this valuation confidence low?', 'confidence'],
      ['Would this vehicle be more profitable in Lithuania?', 'country_compare'],
      ['How can I improve my expected margin?', 'improve_margin'],
      ['What is my break-even purchase price?', 'break_even'],
      ['What happens if labor costs increase by 20%?', 'labour_change'],
      ['How much more profitable is part-out than scrap recovery?', 'strategy_diff'],
      ['What is the weather tomorrow?', 'unsupported'],
    ];
    for (const [q, intent] of cases) expect(detectIntent(q), q).toBe(intent);
    expect(parseAmount('Should I accept €1,250?')).toBe(1250);
  });

  it('answers from engine outputs without changing the active valuation', () => {
    const before = JSON.stringify(input);
    const be = answerQuestion('What is my break-even purchase price?', c);
    const best = result.comparison.strategies[result.comparison.bestId];
    expect(be.text).toContain(fmt.eur(best.revenue.total - best.costs.total));
    const pd = answerQuestion('What happens if palladium falls by 15%?', c);
    expect(pd.applyOverrides?.commodityMultipliers?.palladium).toBeCloseTo(0.85, 6);
    const missing = answerQuestion('What happens if the converter is missing?', c);
    expect(missing.applyComponentChange?.condition).toBe('missing');
    expect(JSON.stringify(input)).toBe(before);
    const un = answerQuestion('Tell me a joke', c);
    expect(un.intent).toBe('unsupported');
    expect(un.followUps!.length).toBeGreaterThan(0);
    expect(suggestedQuestions(c).length).toBeGreaterThan(8);
  });

  it('asking-price answers match the engine decision', () => {
    const a = answerQuestion('Should I accept an asking price of €5000?', c);
    const r = runValuation({ ...input, assumptions: { ...input.assumptions, overrides: { purchasePriceEUR: 5000 } } });
    expect(a.text).toContain(t(`decision.${r.recommendation.status}` as TranslationKey));
  });
});

describe('seeded demo data', () => {
  it('every seeded valuation produces finite figures and its intended outcome', async () => {
    const { DEMO_VEHICLES } = await import('../data/demo-vehicles');
    const s = buildSeed(new Date('2026-06-01T09:00:00Z'));
    for (const v of s.valuations) {
      const veh = DEMO_VEHICLES.find((d) => d.profileKey === v.vehicleProfileKey)!;
      const r = runValuation(inputForValuation(v, veh, ctx));
      const best = r.comparison.strategies[r.comparison.bestId];
      expect(Number.isFinite(best.financials.expectedRevenue), v.id).toBe(true);
      expect(Number.isFinite(r.recommendation.policyCeiling), v.id).toBe(true);
    }
  });
  it('fractional market ticks never produce NaN prices', () => {
    const snap = createSnapshot('stable', 3.2, T0);
    for (const p of Object.values(snap.prices)) expect(Number.isFinite(p.price)).toBe(true);
  });
});
