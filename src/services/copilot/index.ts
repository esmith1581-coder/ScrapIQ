import type {
  CommodityId,
  ComponentType,
  CopilotIntent,
  CopilotMessage,
  CopilotMetric,
  CountryCode,
  RecoveryStrategyId,
  ScenarioOverrides,
  ValuationInput,
  ValuationResult,
} from '../../types/domain';
import { runValuation, breakEvenPrice } from '../valuation-engine';
import type { LiveContext } from '../valuation-engine/build-input';
import type { Formatters, Params, TranslationKey } from '../../i18n';
import { uid } from '../../utils/random';

/**
 * ScrapIQ Copilot: local, deterministic, context-aware assistant.
 * Intent recognition + structured templates + valuation-engine outputs.
 * It never invents figures: every number comes from runValuation().
 * Replaceable by an LLM provider through integrations/llm-provider.
 */

export interface CopilotContext {
  input: ValuationInput;
  result: ValuationResult;
  live: LiveContext;
  t: (key: TranslationKey, params?: Params) => string;
  fmt: Formatters;
}

const COMMODITY_PATTERNS: [CommodityId, RegExp][] = [
  ['palladium', /pallad|pallād|paladž|paladi|pallaad/],
  ['platinum', /platin|platīn|plaatin/],
  ['rhodium', /rhodi|rodij|rodis|roodium|rodžij/],
  ['copper', /copper|varš|vara|vario|varis|vask/],
  ['aluminium', /alumin|alumīn|aliumin|alumiin/],
  ['steel', /steel|tērau|plien|teras|metāll|metalo laužo/],
];

const COMPONENT_PATTERNS: [ComponentType, RegExp][] = [
  ['catalytic_converter', /convert|catalyt|katalizat|katalüsaat|neutraliz/],
  ['hv_battery', /high[- ]?voltage|hv batter|traction|augstsprieg|aukštos įtamp|kõrgepinge|veoaku/],
  ['drive_motor', /drive motor|e-?motor|elektromotor|elektros varikl|veomootor/],
  ['transmission', /transmission|gearbox|ātrumkārb|pavarų dėž|käigukast/],
  ['engine', /engine|motor|dzinē|variklis|variklio|mootor/],
  ['wheels', /wheel|riteņ|disk|ratlank|ratai|velg|rattad/],
  ['headlights', /headl|lamp|lukatur|lukur|žibint|esitul|tuled/],
  ['doors', /door|durv|durys|durų|uks/],
  ['ecu', /ecu|control unit|vadības bloks|valdymo blok|juhtplok/],
  ['interior', /interior|seat|salon|interjer|sēdekļ|sėdyn|sisustus|istme/],
  ['body_panels', /body panel|panel|virsbūv|kėbul|kere/],
  ['exhaust', /exhaust|izpl|išmetim|väljalase|summut/],
  ['wiring', /wiring|harness|vadu|laidų|laidai|juhtme/],
  ['battery_12v', /12 ?v|starter batt|akumulator|aku /],
];

const COUNTRY_PATTERNS: [CountryCode, RegExp][] = [
  ['LT', /lithuan|lietuv|leedu|litv/],
  ['LV', /latvi|läti|latvij|latvių/],
  ['EE', /eston|igaun|eesti|estij|estų/],
];

const NEG = /fall|drop|decreas|down|lower|declin|cut|krīt|samazin|nokrīt|kristu|sumaž|nukris|kris|lang|vähene|odavne|minus|-\s*\d/;
const POS = /rise|rises|increas|up\b|higher|gain|grow|pieaug|palielin|kyl|padidė|išaug|tõus|kasv|suurene|kallin|plus|\+\s*\d/;

export function detectIntent(q: string): CopilotIntent {
  const s = q.toLowerCase();
  const hasPct = /\d+(?:[.,]\d+)?\s*%/.test(s);
  const hasMissing = /missing|absent|removed|trūkst|nav |trūksta|nėra|neb[uū]tų|puudu|puudub/.test(s);
  if (COUNTRY_PATTERNS.some(([, r]) => r.test(s)) && !hasPct) return 'country_compare';
  if (hasMissing && COMPONENT_PATTERNS.some(([, r]) => r.test(s))) return 'component_missing';
  if (COMMODITY_PATTERNS.some(([, r]) => r.test(s))) return 'commodity_change';
  if (/labou?r|darbaspēk|darba izmaks|darbo|tööjõu|töötasu|wage/.test(s)) return 'labour_change';
  if (/break[- ]?even|bezzaud|lūžio|nulli|tasuvus|atsipirk/.test(s)) return 'break_even';
  if (/(accept|asking|offer|pay|pieņem|maksāt|priimt|mokėt|nõustu|maksta|pakkum)/.test(s) && /\d/.test(s)) return 'asking_price';
  if (/first|priorit|order|vispirms|pirmiausia|esmalt|esimese|kõigepealt|järjekor|secīb|eiliškum/.test(s)) return 'recover_first';
  if (/confiden|ticamīb|uzticam|patikim|usaldus|kindlus/.test(s)) return 'confidence';
  if (/part-?out|than scrap|vs\.? scrap|compare|salīdzin|palygin|võrdle|demontāž|izjaukš|išardym|lahtivõt/.test(s)) return 'strategy_diff';
  if (/improve|raise|increase.*margin|uzlabot|palielināt|pagerin|padidin|parand|tõsta|suurendada/.test(s)) return 'improve_margin';
  if (/value|worth|vērt|vertė|kiek vert|väärt|maksab/.test(s) && COMPONENT_PATTERNS.some(([, r]) => r.test(s))) return 'component_value';
  if (/why|recommend|kāpēc|iesak|kodėl|rekomend|miks|soovita/.test(s)) return 'why_strategy';
  return 'unsupported';
}

function parsePercent(q: string, defaultSign: 1 | -1): number | null {
  const s = q.toLowerCase();
  const m = s.match(/([+-]?\s*\d+(?:[.,]\d+)?)\s*%/);
  if (!m) return null;
  let v = Math.abs(parseFloat(m[1].replace(/\s/g, '').replace(',', '.')));
  if (!Number.isFinite(v)) return null;
  v = Math.min(v, 95);
  let sign: 1 | -1 = defaultSign;
  if (NEG.test(s)) sign = -1;
  else if (POS.test(s)) sign = 1;
  return (sign * v) / 100;
}

export function parseAmount(q: string): number | null {
  const m = q.replace(/\u00a0/g, ' ').match(/(\d{1,3}(?:[ ,.]\d{3})+|\d+)(?:[.,]\d{1,2})?/);
  if (!m) return null;
  const v = parseInt(m[1].replace(/[ ,.]/g, ''), 10);
  return Number.isFinite(v) ? v : null;
}

function rerun(ctx: CopilotContext, extra: ScenarioOverrides, mutate?: (i: ValuationInput) => ValuationInput): ValuationResult {
  const base: ValuationInput = {
    ...ctx.input,
    assumptions: { ...ctx.input.assumptions, overrides: { ...ctx.input.assumptions.overrides, ...extra } },
  };
  return runValuation(mutate ? mutate(base) : base);
}

const bestOf = (r: ValuationResult) => r.comparison.strategies[r.comparison.bestId];

function strategyBars(ctx: CopilotContext, r: ValuationResult) {
  return (['scrap', 'hybrid', 'partout'] as RecoveryStrategyId[]).map((id) => ({
    label: ctx.t(`strategy.${id}` as TranslationKey),
    value: Math.round(r.comparison.strategies[id].financials.riskAdjustedContribution),
  }));
}

function confidenceLevel(ctx: CopilotContext, score: number) {
  return ctx.t(score >= 75 ? 'dec.conf.high' : score >= 50 ? 'dec.conf.medium' : 'dec.conf.low').toLowerCase();
}

export function suggestedQuestions(ctx: CopilotContext): string[] {
  const { t, fmt, result, input } = ctx;
  const hasCat = result.components.some((c) => c.type === 'catalytic_converter');
  const catPresent = result.components.some((c) => c.type === 'catalytic_converter' && c.presence !== 'missing');
  const priceProbe = Math.max(50, Math.round((input.askingPriceEUR * 1.1) / 50) * 50);
  const other = (['LT', 'LV', 'EE'] as CountryCode[]).find((c) => c !== input.assumptions.country)!;
  const qs = [
    t('q.why', { strategy: t(`strategy.${result.comparison.bestId}` as TranslationKey).toLowerCase() }),
    hasCat ? t('q.palladium') : t('q.labour'),
    t('q.accept', { price: fmt.eur(priceProbe) }),
    t('q.recoverFirst'),
    ...(hasCat ? [t('q.converter')] : []),
    ...(catPresent ? [t('q.converterMissing')] : []),
    t('q.confidence', { level: confidenceLevel(ctx, result.recommendation.confidence) }),
    t('q.country', { country: t(`country.${other}` as TranslationKey) }),
    t('q.improve'),
    t('q.breakEven'),
    ...(hasCat ? [t('q.labour')] : []),
    t('q.partoutVsScrap'),
  ];
  return qs;
}

function msg(intent: CopilotIntent, text: string, extra: Partial<CopilotMessage> = {}): CopilotMessage {
  return { id: uid('msg'), role: 'assistant', at: new Date().toISOString(), intent, text, ...extra };
}

export function answerQuestion(question: string, ctx: CopilotContext): CopilotMessage {
  const intent = detectIntent(question);
  const { t, fmt, result } = ctx;
  const best = bestOf(result);
  const rec = result.recommendation;
  const sName = (id: RecoveryStrategyId) => t(`strategy.${id}` as TranslationKey);
  const cName = (type: ComponentType) => t(`comp.${type}` as TranslationKey);
  const status = (r: ValuationResult) => t(`decision.${r.recommendation.status}` as TranslationKey);
  const all = suggestedQuestions(ctx);
  const follow = (...idx: number[]) => idx.map((i) => all[i]).filter(Boolean).slice(0, 3);
  const q = question.toLowerCase();

  switch (intent) {
    case 'why_strategy': {
      const [first, second] = result.comparison.ranking;
      const s2 = result.comparison.strategies[second ?? first];
      const parts: string[] = [
        t('a.why', {
          strategy: sName(first),
          ra: fmt.eur(best.financials.riskAdjustedContribution),
          second: fmt.eur(s2.financials.riskAdjustedContribution),
          secondName: sName(second ?? first),
          revenue: fmt.eur(best.revenue.total),
          costs: fmt.eur(best.costs.total),
          price: fmt.eur(best.financials.purchasePrice),
        }),
      ];
      if (first === 'hybrid' && best.partedComponentIds.length) {
        const list = result.components.filter((c) => c.hybridSelected).map((c) => cName(c.type)).join(', ');
        parts.push(t('a.why.hybrid', { n: best.partedComponentIds.length, list }));
      } else if (first === 'partout') parts.push(t('a.why.partout'));
      else parts.push(t('a.why.scrap'));
      parts.push(t('a.why.status', { status: status(result), ceiling: fmt.eur(rec.policyCeiling), asking: fmt.eur(rec.askingPrice) }));
      return msg(intent, parts.join(' '), {
        bars: strategyBars(ctx, result),
        metrics: [
          { labelKey: 'cp.metric.ra', value: best.financials.riskAdjustedContribution, format: 'eur' },
          { labelKey: 'cp.metric.ceiling', value: rec.policyCeiling, format: 'eur' },
          { labelKey: 'cp.metric.margin', value: best.financials.contributionMargin ?? 0, format: 'pct' },
        ],
        followUps: follow(3, 9, 8),
      });
    }

    case 'commodity_change': {
      const commodity = COMMODITY_PATTERNS.find(([, r]) => r.test(q))![0];
      const pct = parsePercent(question, -1) ?? -0.1;
      const content = result.components.some((c) => c.materialLines.some((l) => l.material === commodity && l.quantity > 0)) ||
        result.residualMaterialLines.some((l) => l.material === commodity);
      const name = t(`mat.${commodity}` as TranslationKey).toLowerCase();
      if (!content) return msg(intent, t('a.commodity.none', { commodity: name }), { followUps: follow(0, 7) });
      const prev = ctx.input.assumptions.overrides.commodityMultipliers?.[commodity] ?? 1;
      const overrides: ScenarioOverrides = {
        commodityMultipliers: { ...(ctx.input.assumptions.overrides.commodityMultipliers ?? {}), [commodity]: prev * (1 + pct) },
      };
      const r2 = rerun(ctx, overrides);
      return impactMessage(intent, ctx, r2, overrides, t('a.commodity', {
        commodity: name,
        pct: fmt.signedPct(pct),
        strategy: sName(r2.comparison.bestId),
        delta: fmt.signedEur(bestOf(r2).financials.riskAdjustedContribution - best.financials.riskAdjustedContribution),
        value: fmt.eur(bestOf(r2).financials.riskAdjustedContribution),
        ceilBefore: fmt.eur(rec.policyCeiling),
        ceilAfter: fmt.eur(r2.recommendation.policyCeiling),
      }), follow(1, 6));
    }

    case 'labour_change': {
      const pct = parsePercent(question, 1) ?? 0.2;
      const rate = ctx.input.assumptions.overrides.labourRatePerHour ?? ctx.input.assumptions.countryProfile.labourRatePerHour;
      const overrides: ScenarioOverrides = { labourRatePerHour: Math.round(rate * (1 + pct) * 100) / 100 };
      const r2 = rerun(ctx, overrides);
      const b2 = bestOf(r2);
      const sameStrategy = r2.comparison.strategies[result.comparison.bestId];
      return impactMessage(intent, ctx, r2, overrides, t('a.labour', {
        pct: fmt.signedPct(pct),
        costDelta: fmt.signedEur(sameStrategy.costs.total - best.costs.total),
        strategy: sName(r2.comparison.bestId),
        delta: fmt.signedEur(b2.financials.riskAdjustedContribution - best.financials.riskAdjustedContribution),
        ceilBefore: fmt.eur(rec.policyCeiling),
        ceilAfter: fmt.eur(r2.recommendation.policyCeiling),
      }), follow(8, 9));
    }

    case 'asking_price': {
      const amount = parseAmount(question);
      if (amount === null) return msg(intent, t('a.asking.noPrice'), { followUps: follow(9, 8) });
      const overrides: ScenarioOverrides = { purchasePriceEUR: amount };
      const r2 = rerun(ctx, overrides);
      const b2 = bestOf(r2);
      return msg(intent, t('a.asking', {
        price: fmt.eur(amount),
        status: status(r2),
        ceiling: fmt.eur(r2.recommendation.policyCeiling),
        headroom: fmt.signedEur(r2.recommendation.policyCeiling - amount),
        contribution: fmt.eur(b2.financials.expectedContribution),
        margin: fmt.pct(b2.financials.contributionMargin),
        ra: fmt.eur(b2.financials.riskAdjustedContribution),
      }) + ' ' + t('cp.hypothetical'), {
        applyOverrides: overrides,
        metrics: [
          { labelKey: 'cp.metric.ceiling', value: r2.recommendation.policyCeiling, format: 'eur' },
          { labelKey: 'cp.metric.contribution', value: b2.financials.expectedContribution, format: 'eur' },
          { labelKey: 'cp.metric.margin', value: b2.financials.contributionMargin ?? 0, format: 'pct' },
        ],
        followUps: follow(9, 8),
      });
    }

    case 'recover_first': {
      const rate = ctx.input.assumptions.overrides.labourRatePerHour ?? ctx.input.assumptions.countryProfile.labourRatePerHour;
      void rate;
      const defs = new Map(ctx.input.vehicle.components.map((c) => [c.id, c]));
      const ranked = result.components
        .filter((c) => c.hybridSelected)
        .map((c) => ({ c, hours: defs.get(c.componentId)?.removalHours ?? 1 }))
        .sort((a, b) => b.c.incremental / Math.max(0.2, b.hours) - a.c.incremental / Math.max(0.2, a.hours));
      const hasCat = result.components.some((c) => c.type === 'catalytic_converter' && c.presence !== 'missing');
      if (!ranked.length) {
        return msg(intent, t('a.recoverFirst.none'), { followUps: follow(0, 8) });
      }
      const lines = ranked.map((x, i) =>
        t('a.recoverFirst.item', { n: i + 1, component: cName(x.c.type), gain: fmt.eur(x.c.incremental), hours: fmt.num1(x.hours) }),
      );
      return msg(intent, [t('a.recoverFirst'), ...lines, ...(hasCat ? [t('a.recoverFirst.cat')] : [])].join('\n'), {
        bars: ranked.slice(0, 6).map((x) => ({ label: cName(x.c.type), value: Math.round(x.c.incremental) })),
        followUps: follow(0, 4, 8),
      });
    }

    case 'component_value': {
      const type = COMPONENT_PATTERNS.find(([, r]) => r.test(q))![0];
      const c = result.components.find((x) => x.type === type);
      if (type === 'catalytic_converter') {
        if (!c) return msg(intent, t('a.converter.none'), { followUps: follow(0, 3) });
        if (c.presence === 'missing') return msg(intent, t('a.converter.missing'), { followUps: follow(0, 8) });
        const lines = c.materialLines
          .filter((l) => l.value > 0.5)
          .map((l) => `${t(`mat.${l.material}` as TranslationKey)} ${fmt.num2(l.quantity)} ${l.unit} = ${fmt.eur(l.value)}`)
          .join('; ');
        return msg(intent, t('a.converter', { value: fmt.eur(c.materialValue), lines }), {
          metrics: [{ labelKey: 'cp.metric.value', value: c.materialValue, format: 'eur' }],
          bars: c.materialLines.filter((l) => l.value > 0.5).map((l) => ({ label: t(`mat.${l.material}` as TranslationKey), value: Math.round(l.value) })),
          followUps: follow(5, 1),
        });
      }
      if (!c) return msg('unsupported', t('a.unsupported'), { followUps: all.slice(0, 4) });
      const route = c.hybridSelected ? t('insp.routePart') : t('insp.routeScrap');
      const text = `${cName(c.type)}: ${t('insp.materialValue')} ${fmt.eur(c.materialValue)}; ${t('insp.expectedPart')} ${fmt.eur(c.expectedPartRevenue)} (${t('insp.sellProb')} ${fmt.pct(c.sellProbability)}); ${t('dec.incremental')} ${fmt.signedEur(c.incremental)}. ${t('insp.hybridRoute')}: ${route}.`;
      return msg(intent, text, {
        metrics: [
          { labelKey: 'insp.materialValue', value: c.materialValue, format: 'eur' },
          { labelKey: 'insp.expectedPart', value: c.expectedPartRevenue, format: 'eur' },
        ],
        followUps: follow(3, 0),
      });
    }

    case 'component_missing': {
      const type = COMPONENT_PATTERNS.find(([, r]) => r.test(q))![0];
      const def = ctx.input.vehicle.components.find((c) => c.type === type);
      if (!def) return msg(intent, type === 'catalytic_converter' ? t('a.converter.none') : t('a.unsupported'), { followUps: follow(0, 3) });
      const r2 = rerun(ctx, {}, (i) => ({ ...i, componentStates: { ...i.componentStates, [def.id]: { ...i.componentStates[def.id], condition: 'missing' } } }));
      const params = {
        delta: fmt.signedEur(bestOf(r2).financials.riskAdjustedContribution - best.financials.riskAdjustedContribution),
        ceilBefore: fmt.eur(rec.policyCeiling),
        ceilAfter: fmt.eur(r2.recommendation.policyCeiling),
        status: status(r2),
        component: cName(type).toLowerCase(),
      };
      const text =
        type === 'catalytic_converter'
          ? t('a.converterMissing', { ...params, delta: fmt.eur(best.revenue.total - r2.comparison.strategies[result.comparison.bestId].revenue.total) })
          : t('a.componentMissing', params);
      return msg(intent, text + ' ' + t('cp.hypothetical'), {
        applyComponentChange: { componentId: def.id, condition: 'missing' },
        metrics: [
          { labelKey: 'cp.metric.ra', value: bestOf(r2).financials.riskAdjustedContribution, format: 'eur', delta: bestOf(r2).financials.riskAdjustedContribution - best.financials.riskAdjustedContribution },
          { labelKey: 'cp.metric.ceiling', value: r2.recommendation.policyCeiling, format: 'eur', delta: r2.recommendation.policyCeiling - rec.policyCeiling },
        ],
        followUps: follow(0, 8),
      });
    }

    case 'confidence': {
      const f = rec.confidenceFactors;
      const unverified = result.components
        .filter((c) => c.presence === 'unknown')
        .sort((a, b) => Math.max(b.materialValue, b.expectedPartRevenue) - Math.max(a.materialValue, a.expectedPartRevenue))
        .slice(0, 3)
        .map((c) => cName(c.type));
      const parts = [
        t('a.confidence', {
          score: rec.confidence,
          level: confidenceLevel(ctx, rec.confidence),
          rec: fmt.pct(f.recognition),
          ver: fmt.pct(f.verification),
          comp: fmt.pct(f.completeness),
          cert: fmt.pct(f.certainty),
        }),
        unverified.length ? t('a.confidence.unverified', { list: unverified.join(', ') }) : t('a.confidence.ok'),
        t('a.confidence.note'),
      ];
      return msg(intent, parts.join(' '), {
        bars: [
          { label: t('dec.conf.recognition'), value: Math.round(f.recognition * 100) },
          { label: t('dec.conf.verification'), value: Math.round(f.verification * 100) },
          { label: t('dec.conf.completeness'), value: Math.round(f.completeness * 100) },
          { label: t('dec.conf.certainty'), value: Math.round(f.certainty * 100) },
        ],
        followUps: follow(8, 0),
      });
    }

    case 'country_compare': {
      const code = COUNTRY_PATTERNS.find(([, r]) => r.test(q))![0];
      const country = t(`country.${code}` as TranslationKey);
      if (code === ctx.input.assumptions.country) return msg(intent, t('a.country.same', { country }), { followUps: follow(8, 0) });
      const r2 = rerun(ctx, {}, (i) => ({ ...i, assumptions: { ...i.assumptions, country: code, countryProfile: ctx.live.countries[code] } }));
      const delta = bestOf(r2).financials.riskAdjustedContribution - best.financials.riskAdjustedContribution;
      const text = [
        t('a.country', {
          country,
          strategy: sName(r2.comparison.bestId).toLowerCase(),
          ra: fmt.eur(bestOf(r2).financials.riskAdjustedContribution),
          delta: fmt.signedEur(delta),
          current: t(`country.${ctx.input.assumptions.country}` as TranslationKey),
          ceiling: fmt.eur(r2.recommendation.policyCeiling),
        }),
        t(delta > 0 ? 'a.country.better' : 'a.country.worse', { country }),
      ].join(' ');
      return msg(intent, text, {
        bars: [
          { label: t(`country.${ctx.input.assumptions.country}` as TranslationKey), value: Math.round(best.financials.riskAdjustedContribution) },
          { label: country, value: Math.round(bestOf(r2).financials.riskAdjustedContribution) },
        ],
        followUps: follow(8, 0),
      });
    }

    case 'improve_margin': {
      const lines: string[] = [t('a.improve')];
      lines.push('• ' + t('a.improve.price', { price: fmt.eur(rec.policyCeiling), target: fmt.pct(best.financials.targetMargin) }));
      const unverified = result.components.filter((c) => c.presence === 'unknown').map((c) => cName(c.type));
      if (unverified.length) lines.push('• ' + t('a.improve.verify', { list: unverified.slice(0, 3).join(', ') }));
      const second = result.comparison.ranking[1];
      if (second) {
        lines.push('• ' + t('a.improve.strategy', {
          strategy: sName(result.comparison.bestId).toLowerCase(),
          delta: fmt.eur(best.financials.riskAdjustedContribution - result.comparison.strategies[second].financials.riskAdjustedContribution),
        }));
      }
      let bestCountry: { code: CountryCode; delta: number } | null = null;
      for (const code of ['LV', 'LT', 'EE'] as CountryCode[]) {
        if (code === ctx.input.assumptions.country) continue;
        const r2 = rerun(ctx, {}, (i) => ({ ...i, assumptions: { ...i.assumptions, country: code, countryProfile: ctx.live.countries[code] } }));
        const d = bestOf(r2).financials.riskAdjustedContribution - best.financials.riskAdjustedContribution;
        if (d > 0 && (!bestCountry || d > bestCountry.delta)) bestCountry = { code, delta: d };
      }
      if (bestCountry) lines.push('• ' + t('a.improve.country', { country: t(`country.${bestCountry.code}` as TranslationKey), delta: fmt.eur(bestCountry.delta) }));
      if (best.costs.transport > 0) lines.push('• ' + t('a.improve.supplier', { amount: fmt.eur(best.costs.transport) }));
      return msg(intent, lines.join('\n'), {
        metrics: [
          { labelKey: 'cp.metric.margin', value: best.financials.contributionMargin ?? 0, format: 'pct' },
          { labelKey: 'cp.metric.ceiling', value: rec.policyCeiling, format: 'eur' },
        ],
        followUps: follow(9, 6),
      });
    }

    case 'break_even': {
      const be = breakEvenPrice(best.revenue.total, best.costs.total);
      const beRisk = Math.max(0, be - best.financials.uncertaintyReserve);
      return msg(intent, t('a.breakEven', { be: fmt.eur(be), beRisk: fmt.eur(beRisk), ceiling: fmt.eur(best.financials.maxPurchasePrice) }), {
        metrics: [
          { labelKey: 'cp.metric.breakEven', value: be, format: 'eur' },
          { labelKey: 'cp.metric.ceiling', value: rec.policyCeiling, format: 'eur' },
        ],
        followUps: follow(2, 8),
      });
    }

    case 'strategy_diff': {
      const s = result.comparison.strategies;
      const delta = s.partout.financials.riskAdjustedContribution - s.scrap.financials.riskAdjustedContribution;
      return msg(intent, t('a.diff', {
        partout: fmt.eur(s.partout.financials.riskAdjustedContribution),
        scrap: fmt.eur(s.scrap.financials.riskAdjustedContribution),
        delta: fmt.signedEur(delta),
        rev: fmt.eur(s.partout.revenue.total - s.scrap.revenue.total),
        cost: fmt.eur(s.partout.costs.total - s.scrap.costs.total),
      }), { bars: strategyBars(ctx, result), followUps: follow(0, 3) });
    }

    default:
      return msg('unsupported', t('a.unsupported'), { followUps: all.slice(0, 4) });
  }
}

function impactMessage(
  intent: CopilotIntent,
  ctx: CopilotContext,
  r2: ValuationResult,
  overrides: ScenarioOverrides,
  text: string,
  followUps: string[],
): CopilotMessage {
  const { t } = ctx;
  const r1 = ctx.result;
  const b1 = bestOf(r1);
  const b2 = bestOf(r2);
  const extra: string[] = [];
  if (r2.comparison.bestId !== r1.comparison.bestId) {
    extra.push(t('a.commodity.flip', { from: t(`strategy.${r1.comparison.bestId}` as TranslationKey), to: t(`strategy.${r2.comparison.bestId}` as TranslationKey) }));
  }
  if (r2.recommendation.status !== r1.recommendation.status) {
    extra.push(t('a.commodity.status', { from: t(`decision.${r1.recommendation.status}` as TranslationKey), to: t(`decision.${r2.recommendation.status}` as TranslationKey) }));
  }
  const metrics: CopilotMetric[] = [
    { labelKey: 'cp.metric.ra', value: b2.financials.riskAdjustedContribution, format: 'eur', delta: b2.financials.riskAdjustedContribution - b1.financials.riskAdjustedContribution },
    { labelKey: 'cp.metric.ceiling', value: r2.recommendation.policyCeiling, format: 'eur', delta: r2.recommendation.policyCeiling - r1.recommendation.policyCeiling },
  ];
  return {
    id: uid('msg'),
    role: 'assistant',
    at: new Date().toISOString(),
    intent,
    text: [text, ...extra, t('cp.hypothetical')].join(' '),
    metrics,
    applyOverrides: overrides,
    followUps,
  };
}
