import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCircle2, XCircle, AlertTriangle, Trophy, Clock, Wrench, Layers, Globe2, Sparkles, Info } from 'lucide-react';
import type { CountryCode, RecoveryStrategyId } from '../../types/domain';
import { STRATEGIES } from '../../types/domain';
import { AnimatedValue, Badge, Button, Card, Hint, Metric, NumberInput, ProgressBar, SectionTitle, Select } from '../../components/ui';
import { DecisionBadge, DecisionIcon, DECISION_TONE } from '../../components/valuation/badges';
import { axisProps, chartColors, tooltipStyle } from '../../components/charts/theme';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useValuations } from '../../store/valuations';
import { useUI } from '../../store/ui';
import type { ValuationData } from './useValuationData';
import { runValuation, breakEvenPrice } from '../../services/valuation-engine';
import { COUNTRY_CODES } from '../../data/country-profiles';
import { COMPONENT_ICONS } from '../inspection/InspectionTab';

export function DecisionTab({ data, editable }: { data: ValuationData; editable: boolean }) {
  const { t, fmt } = useI18n();
  const update = useValuations((s) => s.update);
  const askCopilot = useUI((s) => s.askCopilot);
  const { valuation, result, input, live } = data;
  const rec = result.recommendation;
  const cmp = result.comparison;
  const [view, setView] = useState<RecoveryStrategyId>(cmp.bestId);
  const s = cmp.strategies[view];
  const best = cmp.strategies[cmp.bestId];
  const f = best.financials;
  const sName = (id: RecoveryStrategyId) => t(`strategy.${id}` as TranslationKey);

  const countryResults = useMemo(
    () =>
      COUNTRY_CODES.map((code) => {
        const r =
          code === valuation.country
            ? result
            : runValuation({ ...input, assumptions: { ...input.assumptions, country: code, countryProfile: live.countries[code] } });
        return { code, r };
      }),
    [input, live.countries, result, valuation.country],
  );

  const chartData = STRATEGIES.map((id) => {
    const x = cmp.strategies[id];
    return {
      id,
      name: sName(id),
      revenue: Math.round(x.revenue.total),
      costs: Math.round(x.costs.total),
      contribution: Math.round(x.financials.expectedContribution),
      ra: Math.round(x.financials.riskAdjustedContribution),
    };
  });
  const stackData = STRATEGIES.map((id) => {
    const x = cmp.strategies[id];
    return {
      name: sName(id),
      [t('rev.parts')]: Math.round(x.revenue.parts),
      [t('rev.componentMaterials')]: Math.round(x.revenue.componentMaterials),
      [t('rev.residual')]: Math.round(x.revenue.residual),
      [t('common.costs')]: -Math.round(x.costs.total),
      [t('dec.purchasePrice')]: -Math.round(x.financials.purchasePrice),
    };
  });
  const tone = DECISION_TONE[rec.status];
  const headroom = rec.policyCeiling - rec.askingPrice;
  const confLevel = rec.confidence >= 75 ? 'high' : rec.confidence >= 50 ? 'medium' : 'low';
  const gaugeMax = Math.max(rec.economicCeiling, rec.askingPrice, rec.policyCeiling, 1) * 1.15;
  const uncertaintyNotes = data.baseVehicle.demo.uncertaintyKeys;

  return (
    <div className="space-y-4">
      {/* Hero */}
      <div className="grid xl:grid-cols-[1.15fr_1fr] gap-4">
        <Card className="relative overflow-hidden">
          <div
            className={clsx(
              'absolute inset-x-0 top-0 h-1',
              tone === 'accent' && 'bg-accent',
              tone === 'info' && 'bg-accent2',
              tone === 'warn' && 'bg-warn',
              tone === 'neg' && 'bg-neg',
              tone === 'neutral' && 'bg-muted',
            )}
          />
          <div className="card-pad space-y-5">
            <div className="flex items-start gap-3">
              <span
                className={clsx(
                  'h-11 w-11 rounded-2xl flex items-center justify-center shrink-0',
                  tone === 'accent' && 'bg-accent/15 text-accent',
                  tone === 'info' && 'bg-accent2/15 text-accent2',
                  tone === 'warn' && 'bg-warn/15 text-warn',
                  tone === 'neg' && 'bg-neg/15 text-neg',
                  tone === 'neutral' && 'bg-elevated text-muted',
                )}
              >
                <DecisionIcon status={rec.status} size={22} />
              </span>
              <div className="min-w-0">
                <div className="label">{t('dec.title')}</div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">{t(`decision.${rec.status}` as TranslationKey)}</h2>
                <p className="text-sm text-muted mt-0.5">{t(`decisiondesc.${rec.status}` as TranslationKey)}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-elevated/50 p-4">
                <div className="label flex items-center gap-1">
                  {t('dec.maxPrice')}
                  <Hint text={t('dec.formulaText')} />
                </div>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight mt-1">
                  {f.viable ? <AnimatedValue value={rec.policyCeiling} format={fmt.eur} /> : <span className="text-neg text-2xl">{t('dec.notViable')}</span>}
                </div>
                <div className="text-xs text-muted mt-1 tabular">
                  {t('dec.economic')}: {fmt.eur(rec.economicCeiling)} · {t('dec.policy')}: {fmt.eur(rec.policyCeiling)}
                </div>
              </div>
              <div className="rounded-2xl border border-line p-4">
                <label htmlFor="asking" className="label">{t('dec.asking')}</label>
                {editable ? (
                  <NumberInput id="asking" value={valuation.askingPriceEUR} min={0} max={100000} suffix="€" onCommit={(n) => update(valuation.id, { askingPriceEUR: n })} className="mt-1" />
                ) : (
                  <div className="text-2xl font-semibold tabular mt-1">{fmt.eur(valuation.askingPriceEUR)}</div>
                )}
                <div className={clsx('text-xs mt-2 tabular font-medium flex items-center gap-1', headroom >= 0 ? 'text-accent' : 'text-neg')}>
                  {headroom >= 0 ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                  {t('dec.headroom')}: {fmt.signedEur(headroom)}
                </div>
              </div>
            </div>

            {/* Gauge: asking vs ceilings */}
            <div aria-hidden className="pt-2">
              <div className="relative h-3 rounded-full bg-elevated overflow-visible">
                <div className="absolute inset-y-0 left-0 rounded-full bg-accent/30" style={{ width: `${(rec.policyCeiling / gaugeMax) * 100}%` }} />
                <div className="absolute inset-y-0 left-0 rounded-full bg-accent2/20" style={{ width: `${(rec.economicCeiling / gaugeMax) * 100}%` }} />
                <div className="absolute -top-1.5 h-6 w-0.5 bg-fg" style={{ left: `${(rec.askingPrice / gaugeMax) * 100}%` }} />
              </div>
              <div className="flex justify-between text-[10px] text-muted mt-1.5">
                <span>€0</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-accent/60" />{t('dec.policy')}</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-accent2/40" />{t('dec.economic')}</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-0.5 bg-fg" />{t('dec.asking')}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent" icon={<Trophy size={11} />}>{t('dec.recommended')}: {sName(cmp.bestId)}</Badge>
              <Badge tone="neutral" icon={<Clock size={11} />}>{t('dec.recoveryTime')}: {t('dec.days', { n: best.recoveryDays })}</Badge>
              <Button size="sm" variant="ghost" icon={<Sparkles size={13} />} onClick={() => askCopilot(t('q.why', { strategy: sName(cmp.bestId).toLowerCase() }))}>
                {t('q.why', { strategy: sName(cmp.bestId).toLowerCase() })}
              </Button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="dec-country">{t('dec.countryCompare')}</label>
                <Select<CountryCode>
                  id="dec-country"
                  className="mt-1"
                  disabled={!editable}
                  value={valuation.country}
                  onChange={(c) => update(valuation.id, { country: c })}
                  options={COUNTRY_CODES.map((c) => ({ value: c, label: t(`country.${c}` as TranslationKey) }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="dec-sup">{t('dec.supplier')}</label>
                <Select
                  id="dec-sup"
                  className="mt-1"
                  disabled={!editable}
                  value={valuation.supplierId ?? ''}
                  onChange={(id) => update(valuation.id, { supplierId: id || null })}
                  options={[{ value: '', label: t('dec.noSupplier') }, ...live.suppliers.map((x) => ({ value: x.id, label: x.name }))]}
                />
              </div>
            </div>
            <p className="text-[11px] text-muted">
              {t('dec.policyDetail', {
                ded: fmt.pct(input.assumptions.countryProfile.policy.ceilingDeductionPct),
                adj: input.assumptions.supplier ? fmt.signedPct(input.assumptions.supplier.priceAdjustmentPct / 100) : '0%',
                fix: fmt.eur(input.assumptions.supplier?.fixedDiscountEUR ?? 0),
                cap: fmt.eur(input.assumptions.countryProfile.policy.maxPurchaseCapEUR),
              })}
            </p>
          </div>
        </Card>

        <Card className="card-pad space-y-5">
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Metric label={t('dec.expectedRevenue')} value={f.expectedRevenue} format={fmt.eur} sub={t('dec.gross')} />
            <Metric label={t('dec.operatingCosts')} value={f.operatingCosts} format={fmt.eur} />
            <Metric label={t('dec.expectedContribution')} value={f.expectedContribution} format={fmt.eur} tone="auto" sub={t('dec.profit')} />
            <Metric label={t('dec.riskAdjusted')} value={f.riskAdjustedContribution} format={fmt.eur} tone="auto" sub={t('dec.riskView')} />
            <Metric label={t('dec.margin')} value={f.contributionMargin ?? 0} format={(n) => (f.contributionMargin === null ? '—' : fmt.pct(n))} tone="auto" />
            <Metric label={t('dec.raMargin')} value={f.riskAdjustedMargin ?? 0} format={(n) => (f.riskAdjustedMargin === null ? '—' : fmt.pct(n))} tone="auto" />
            <Metric label={t('dec.target')} value={f.targetMargin} format={fmt.pct} />
            <Metric label={t('dec.reserve')} value={f.uncertaintyReserve} format={fmt.eur} hint={t('dec.reserveNote')} />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="label flex items-center gap-1">{t('dec.range')}<Hint text={t('dec.rangeNote')} /></span>
            </div>
            <RangeBar low={best.range.low} base={best.range.base} high={best.range.high} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="label flex items-center gap-1">{t('dec.confidence')}<Hint text={t('dec.confNote')} /></span>
              <span className="text-sm font-semibold tabular">
                {rec.confidence}/100 · {t(`dec.conf.${confLevel}` as TranslationKey)}
              </span>
            </div>
            <ProgressBar value={rec.confidence / 100} tone={confLevel === 'high' ? 'accent' : confLevel === 'medium' ? 'info' : 'warn'} label={t('dec.confidence')} />
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-3 text-xs">
              {(['recognition', 'verification', 'completeness', 'certainty'] as const).map((k) => (
                <div key={k} className="flex justify-between">
                  <span className="text-muted">{t(`dec.conf.${k}` as TranslationKey)}</span>
                  <span className="tabular">{fmt.pct(rec.confidenceFactors[k])}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Warnings & checks */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="card-pad">
          <SectionTitle title={t('dec.warnings')} icon={<AlertTriangle size={16} className="text-warn" />} />
          {rec.warnings.length === 0 ? (
            <p className="text-sm text-muted">{t('dec.noWarnings')}</p>
          ) : (
            <ul className="space-y-2">
              {rec.warnings.map((w) => (
                <li
                  key={w}
                  className={clsx(
                    'text-sm rounded-xl px-3 py-2 flex gap-2',
                    ['ev_safety', 'not_viable', 'converter_missing'].includes(w) ? 'bg-neg/10 text-neg' : w === 'converter_estimate' ? 'bg-elevated text-muted' : 'bg-warn/10 text-warn',
                  )}
                >
                  {w === 'converter_estimate' ? <Info size={15} className="shrink-0 mt-0.5" /> : <AlertTriangle size={15} className="shrink-0 mt-0.5" />}
                  {t(`warn.${w}` as TranslationKey)}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="card-pad">
          <SectionTitle title={t('dec.checks')} sub={sName(cmp.bestId)} />
          <ul className="space-y-2">
            {rec.checks.map((c) => (
              <li key={c.key} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2">
                  {c.passed ? <CheckCircle2 size={16} className="text-accent" /> : <XCircle size={16} className="text-neg" />}
                  {t(`check.${c.key}` as TranslationKey)}
                </span>
                <span className={clsx('text-xs font-medium', c.passed ? 'text-accent' : 'text-neg')}>{c.passed ? t('common.pass') : t('common.fail')}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Strategy comparison */}
      <Card className="card-pad">
        <SectionTitle title={t('dec.compare')} />
        <div className="grid md:grid-cols-3 gap-3" role="radiogroup" aria-label={t('dec.compare')}>
          {STRATEGIES.map((id) => {
            const x = cmp.strategies[id];
            const isBest = id === cmp.bestId;
            const isView = id === view;
            const same = id === 'hybrid' && x.partedComponentIds.length === 0;
            return (
              <button
                key={id}
                role="radio"
                aria-checked={isView}
                onClick={() => setView(id)}
                className={clsx(
                  'text-left rounded-2xl border p-4 transition relative',
                  isView ? 'border-accent2/70 bg-accent2/5' : 'border-line hover:bg-elevated/40',
                  !x.eligible && 'opacity-60',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{sName(id)}</span>
                  {isBest && <Badge tone="accent" icon={<Trophy size={11} />}>{t('dec.recommended')}</Badge>}
                </div>
                <p className="text-xs text-muted mt-1 min-h-[32px]">{!x.eligible ? t('strategy.ineligible') : same ? t('strategy.sameAsScrap') : t(`strategy.${id}.desc` as TranslationKey)}</p>
                <div className={clsx('text-2xl font-semibold tabular mt-3', x.financials.riskAdjustedContribution < 0 ? 'text-neg' : 'text-fg')}>
                  <AnimatedValue value={x.financials.riskAdjustedContribution} format={fmt.eur} />
                </div>
                <div className="text-[11px] text-muted">{t('dec.riskAdjusted')}</div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 mt-3 text-xs">
                  <dt className="text-muted">{t('common.revenue')}</dt>
                  <dd className="text-right tabular">{fmt.eur(x.revenue.total)}</dd>
                  <dt className="text-muted">{t('common.costs')}</dt>
                  <dd className="text-right tabular">{fmt.eur(x.costs.total)}</dd>
                  <dt className="text-muted">{t('dec.expectedContribution')}</dt>
                  <dd className="text-right tabular">{fmt.eur(x.financials.expectedContribution)}</dd>
                  <dt className="text-muted">{t('dec.policy')}</dt>
                  <dd className="text-right tabular font-medium">{fmt.eur(x.policyCeiling)}</dd>
                  <dt className="text-muted">{t('dec.recoveryTime')}</dt>
                  <dd className="text-right tabular">{t('dec.days', { n: x.recoveryDays })}</dd>
                  <dt className="text-muted">{t('dec.removeList')}</dt>
                  <dd className="text-right tabular">{t('dec.partsCount', { n: x.partedComponentIds.length })}</dd>
                </dl>
              </button>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-2 gap-6 mt-6">
          <div>
            <h3 className="text-sm font-medium mb-2">{t('dec.contributionChart')}</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={chartColors.line} strokeOpacity={0.5} />
                  <XAxis dataKey="name" {...axisProps} />
                  <YAxis {...axisProps} tickFormatter={(v) => fmt.eur(v)} width={72} />
                  <Tooltip {...tooltipStyle} formatter={(v: number) => fmt.eur(v)} />
                  <ReferenceLine y={0} stroke={chartColors.muted} />
                  <Bar dataKey="ra" name={t('dec.riskAdjusted')} radius={[6, 6, 0, 0]} onClick={(d: { id?: RecoveryStrategyId }) => d.id && setView(d.id)}>
                    {chartData.map((d) => (
                      <Cell key={d.id} fill={d.ra < 0 ? chartColors.neg : d.id === cmp.bestId ? chartColors.accent : chartColors.accent2} cursor="pointer" />
                    ))}
                  </Bar>
                  <Bar dataKey="contribution" name={t('dec.expectedContribution')} fill={chartColors.muted} fillOpacity={0.45} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-medium mb-2">{t('dec.revenueVsCost')}</h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stackData} stackOffset="sign" margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={chartColors.line} strokeOpacity={0.5} />
                  <XAxis dataKey="name" {...axisProps} />
                  <YAxis {...axisProps} tickFormatter={(v) => fmt.eur(v)} width={72} />
                  <Tooltip {...tooltipStyle} formatter={(v: number) => fmt.eur(Math.abs(v))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={0} stroke={chartColors.muted} />
                  <Bar dataKey={t('rev.parts')} stackId="a" fill={chartColors.accent} />
                  <Bar dataKey={t('rev.componentMaterials')} stackId="a" fill={chartColors.accent2} />
                  <Bar dataKey={t('rev.residual')} stackId="a" fill="rgb(var(--c-accent2) / .45)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey={t('common.costs')} stackId="a" fill={chartColors.warn} />
                  <Bar dataKey={t('dec.purchasePrice')} stackId="a" fill={chartColors.neg} fillOpacity={0.7} radius={[0, 0, 6, 6]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </Card>

      {/* Breakdown */}
      <div className="grid lg:grid-cols-[1fr_1.3fr] gap-4">
        <Card className="card-pad">
          <SectionTitle title={t('dec.breakdown')} sub={sName(view)} />
          <table className="w-full text-sm tabular">
            <tbody>
              <Row label={t('rev.parts')} v={s.revenue.parts} />
              <Row label={t('rev.componentMaterials')} v={s.revenue.componentMaterials} />
              <Row label={t('rev.residual')} v={s.revenue.residual} />
              <Row label={t('dec.expectedRevenue')} v={s.revenue.total} strong />
              {(['labour', 'processing', 'depollution', 'storage', 'transport', 'salesHandling', 'other'] as const).map((k) => (
                <Row key={k} label={t(`cost.${k}` as TranslationKey)} v={-s.costs[k]} />
              ))}
              <Row label={t('dec.operatingCosts')} v={-s.costs.total} strong />
              <Row label={t('dec.purchasePrice')} v={-s.financials.purchasePrice} />
              <Row label={t('dec.expectedContribution')} v={s.financials.expectedContribution} strong />
              <Row label={t('dec.reserve')} v={-s.financials.uncertaintyReserve} />
              <Row label={t('dec.riskAdjusted')} v={s.financials.riskAdjustedContribution} strong />
              <Row label={t('dec.breakEven')} v={breakEvenPrice(s.revenue.total, s.costs.total)} muted />
            </tbody>
          </table>
          <div className="mt-4 rounded-xl bg-elevated/60 p-3 text-xs">
            <div className="label mb-1">{t('dec.formula')}</div>
            <p className="font-mono text-[11px]">{t('dec.formulaText')}</p>
            <p className="mt-1 tabular">
              {fmt.eur(s.revenue.total)} × (1 − {fmt.pct(s.financials.targetMargin)}) − {fmt.eur(s.costs.total)} − {fmt.eur(s.financials.uncertaintyReserve)} = <b>{fmt.eur(s.financials.maxPurchasePrice)}</b>
            </p>
          </div>
        </Card>

        <Card className="card-pad">
          <SectionTitle title={t('dec.componentContribution')} />
          <div className="overflow-x-auto -mx-2 scrollbar-thin">
            <table className="w-full text-xs tabular min-w-[520px]">
              <thead className="text-muted">
                <tr className="text-left">
                  <th className="font-medium px-2 py-1.5">{t('dec.component')}</th>
                  <th className="font-medium px-2 py-1.5 text-right">{t('dec.partNet')}</th>
                  <th className="font-medium px-2 py-1.5 text-right">{t('dec.scrapNet')}</th>
                  <th className="font-medium px-2 py-1.5 text-right">{t('dec.incremental')}</th>
                  <th className="font-medium px-2 py-1.5">{t('dec.route')}</th>
                </tr>
              </thead>
              <tbody>
                {[...result.components]
                  .sort((a, b) => b.incremental - a.incremental)
                  .map((c) => {
                    const Icon = COMPONENT_ICONS[c.type];
                    return (
                      <tr key={c.componentId} className="border-t border-line/50 align-top">
                        <td className="px-2 py-2">
                          <span className="flex items-center gap-2 font-medium text-[13px]">
                            <Icon size={14} className="text-muted" />
                            {t(`comp.${c.type}` as TranslationKey)}
                          </span>
                          <span className="block text-[11px] text-muted mt-0.5 max-w-[260px]">
                            {t(`reason.${c.hybridReason}` as TranslationKey, { amount: fmt.eur(Math.abs(c.incremental)), min: fmt.eur(input.assumptions.rules.hybridMinIncrementEUR) })}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-right">{c.resaleEligible ? fmt.eur(c.partContribution) : '—'}</td>
                        <td className="px-2 py-2 text-right">{fmt.eur(c.scrapContribution)}</td>
                        <td className={clsx('px-2 py-2 text-right font-semibold', c.incremental < 0 ? 'text-neg' : c.incremental > 0 ? 'text-accent' : 'text-muted')}>
                          {c.resaleEligible ? fmt.signedEur(c.incremental) : '—'}
                        </td>
                        <td className="px-2 py-2">
                          {c.hybridSelected ? (
                            <Badge tone="accent" icon={<Wrench size={10} />}>{t('insp.routePart')}</Badge>
                          ) : (
                            <Badge tone="neutral" icon={<Layers size={10} />}>{t('insp.routeScrap')}</Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-line">
            <Metric size="sm" label={t('dec.removeList')} value={best.partedComponentIds.length} format={fmt.num} />
            <Metric size="sm" label={t('dec.residualScrap')} value={best.revenue.residual} format={fmt.eur} />
            <Metric size="sm" label={t('dec.recoveryTime')} value={best.recoveryDays} format={(n) => t('dec.days', { n: Math.round(n) })} />
          </div>
        </Card>
      </div>

      {/* Country comparison & risks */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="card-pad">
          <SectionTitle title={t('dec.countryCompare')} sub={t('dec.countryNote')} icon={<Globe2 size={16} className="text-accent2" />} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {countryResults.map(({ code, r }) => {
              const b = r.comparison.strategies[r.comparison.bestId];
              const isCur = code === valuation.country;
              return (
                <div key={code} className={clsx('rounded-xl border p-3', isCur ? 'border-accent/60 bg-accent/5' : 'border-line')}>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm">{t(`country.${code}` as TranslationKey)}</span>
                    {isCur && <Badge tone="accent">{t('dec.selected')}</Badge>}
                  </div>
                  <div className="text-[11px] text-muted mt-1">{sName(r.comparison.bestId)}</div>
                  <div className={clsx('text-lg font-semibold tabular', b.financials.riskAdjustedContribution < 0 && 'text-neg')}>{fmt.eur(b.financials.riskAdjustedContribution)}</div>
                  <div className="text-[11px] text-muted tabular">{t('dec.policy')}: {fmt.eur(r.recommendation.policyCeiling)}</div>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <DecisionBadge status={r.recommendation.status} />
                    {!isCur && editable && (
                      <button className="text-xs text-accent2 font-medium" onClick={() => update(valuation.id, { country: code })}>
                        {t('dec.useCountry')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
        <Card className="card-pad">
          <SectionTitle title={t('dec.risks')} />
          <ul className="space-y-1.5 text-sm">
            {uncertaintyNotes.map((k) => (
              <li key={k} className="flex gap-2">
                <AlertTriangle size={14} className="text-warn shrink-0 mt-0.5" /> {t(k as TranslationKey)}
              </li>
            ))}
            {result.components
              .filter((c) => c.condition === 'unverified')
              .map((c) => (
                <li key={c.componentId} className="flex gap-2 text-muted">
                  <Info size={14} className="shrink-0 mt-0.5" /> {t(`comp.${c.type}` as TranslationKey)}: {t('insp.unverifiedNote', { p: fmt.pct(input.assumptions.rules.unverifiedPresenceProbability) })}
                </li>
              ))}
            <li className="flex gap-2 text-muted">
              <Info size={14} className="shrink-0 mt-0.5" /> {t('dec.rangeNote')}
            </li>
          </ul>
          <div className="mt-3">
            <DecisionBadge status={rec.status} />
          </div>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, v, strong, muted }: { label: string; v: number; strong?: boolean; muted?: boolean }) {
  const { fmt } = useI18n();
  return (
    <tr className={clsx('border-t border-line/50', strong && 'font-semibold')}>
      <td className={clsx('py-1.5 pr-2', muted && 'text-muted')}>{label}</td>
      <td className={clsx('py-1.5 text-right', v < 0 && !strong && 'text-muted', strong && v < 0 && 'text-neg')}>{fmt.eur(v)}</td>
    </tr>
  );
}

function RangeBar({ low, base, high }: { low: number; base: number; high: number }) {
  const { t, fmt } = useI18n();
  const min = Math.min(low, 0);
  const max = Math.max(high, 1);
  const span = max - min || 1;
  const pos = (v: number) => `${((v - min) / span) * 100}%`;
  return (
    <div className="mt-2">
      <div className="relative h-8">
        <div className="absolute top-1/2 -translate-y-1/2 inset-x-0 h-1.5 rounded-full bg-elevated" />
        <div className="absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-gradient-to-r from-warn/70 via-accent2/70 to-accent/70" style={{ left: pos(low), right: `calc(100% - ${pos(high)})` }} />
        {min < 0 && <div className="absolute top-1 bottom-1 w-px bg-muted" style={{ left: pos(0) }} />}
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-fg border-2 border-surface" style={{ left: pos(base) }} />
      </div>
      <div className="grid grid-cols-3 text-xs tabular">
        <div>
          <div className="text-muted">{t('dec.low')}</div>
          <div className={clsx('font-medium', low < 0 && 'text-neg')}>{fmt.eur(low)}</div>
        </div>
        <div className="text-center">
          <div className="text-muted">{t('dec.base')}</div>
          <div className="font-semibold">{fmt.eur(base)}</div>
        </div>
        <div className="text-right">
          <div className="text-muted">{t('dec.high')}</div>
          <div className="font-medium">{fmt.eur(high)}</div>
        </div>
      </div>
    </div>
  );
}
