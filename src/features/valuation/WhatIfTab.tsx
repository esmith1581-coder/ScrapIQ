import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RotateCcw, TrendingUp, TrendingDown, Save, Trash2, Upload, ArrowRight, Info } from 'lucide-react';
import type { CommodityId, ScenarioOverrides } from '../../types/domain';
import { STRATEGIES } from '../../types/domain';
import { AnimatedValue, Badge, Button, Card, SectionTitle } from '../../components/ui';
import { DecisionBadge } from '../../components/valuation/badges';
import { axisProps, chartColors, tooltipStyle } from '../../components/charts/theme';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useValuations } from '../../store/valuations';
import { useUI } from '../../store/ui';
import type { ValuationData } from './useValuationData';
import { runValuation } from '../../services/valuation-engine';

const COMMODITIES: CommodityId[] = ['platinum', 'palladium', 'rhodium', 'steel', 'aluminium', 'copper'];

export const BEST_CASE: ScenarioOverrides = {
  commodityMultipliers: { platinum: 1.15, palladium: 1.15, rhodium: 1.15, steel: 1.15, aluminium: 1.15, copper: 1.15 },
  batteryValueMultiplier: 1.15,
  resalePriceMultiplier: 1.15,
  sellThroughMultiplier: 1.15,
  storageMultiplier: 0.8,
};
export const WORST_CASE: ScenarioOverrides = {
  commodityMultipliers: { platinum: 0.85, palladium: 0.85, rhodium: 0.85, steel: 0.85, aluminium: 0.85, copper: 0.85 },
  batteryValueMultiplier: 0.85,
  resalePriceMultiplier: 0.85,
  sellThroughMultiplier: 0.85,
  storageMultiplier: 1.25,
};

export function WhatIfTab({ data, editable }: { data: ValuationData; editable: boolean }) {
  const { t, fmt } = useI18n();
  const { valuation, input, result: baseline } = data;
  const whatIf = useValuations((s) => s.whatIf[valuation.id]) ?? {};
  const setWhatIf = useValuations((s) => s.setWhatIf);
  const saveScenario = useValuations((s) => s.saveScenario);
  const deleteScenario = useValuations((s) => s.deleteScenario);
  const update = useValuations((s) => s.update);
  const toast = useUI((s) => s.toast);
  const confirm = useUI((s) => s.requestConfirm);
  const [name, setName] = useState('');

  const rules = input.assumptions.rules;
  const profile = input.assumptions.countryProfile;
  const modified = useMemo(
    () =>
      runValuation({
        ...input,
        assumptions: {
          ...input.assumptions,
          overrides: {
            ...input.assumptions.overrides,
            ...whatIf,
            commodityMultipliers: { ...(input.assumptions.overrides.commodityMultipliers ?? {}), ...(whatIf.commodityMultipliers ?? {}) },
          },
        },
      }),
    [input, whatIf],
  );

  const set = (p: ScenarioOverrides) => setWhatIf(valuation.id, { ...whatIf, ...p });
  const setCommodity = (id: CommodityId, mult: number) => set({ commodityMultipliers: { ...(whatIf.commodityMultipliers ?? {}), [id]: mult } });
  const changed = countChanges(whatIf);

  const b0 = baseline.comparison.strategies[baseline.comparison.bestId];
  const b1 = modified.comparison.strategies[modified.comparison.bestId];
  const decisionChanged = baseline.recommendation.status !== modified.recommendation.status || baseline.comparison.bestId !== modified.comparison.bestId;
  const askingBase = input.assumptions.overrides.purchasePriceEUR ?? valuation.askingPriceEUR;
  const priceMax = Math.max(500, Math.ceil((Math.max(askingBase, baseline.recommendation.economicCeiling) * 2) / 100) * 100);

  const rows: { key: TranslationKey; a: number; b: number; pct?: boolean }[] = [
    { key: 'dec.policy', a: baseline.recommendation.policyCeiling, b: modified.recommendation.policyCeiling },
    { key: 'dec.economic', a: baseline.recommendation.economicCeiling, b: modified.recommendation.economicCeiling },
    { key: 'dec.expectedRevenue', a: b0.revenue.total, b: b1.revenue.total },
    { key: 'dec.operatingCosts', a: b0.costs.total, b: b1.costs.total },
    { key: 'dec.expectedContribution', a: b0.financials.expectedContribution, b: b1.financials.expectedContribution },
    { key: 'dec.riskAdjusted', a: b0.financials.riskAdjustedContribution, b: b1.financials.riskAdjustedContribution },
    { key: 'dec.margin', a: b0.financials.contributionMargin ?? 0, b: b1.financials.contributionMargin ?? 0, pct: true },
  ];

  const chart = STRATEGIES.map((id) => ({
    name: t(`strategy.${id}` as TranslationKey),
    [t('common.baseline')]: Math.round(baseline.comparison.strategies[id].financials.riskAdjustedContribution),
    [t('wi.modified')]: Math.round(modified.comparison.strategies[id].financials.riskAdjustedContribution),
  }));

  const applyToValuation = () =>
    confirm({
      title: t('wi.applyToValuation'),
      text: t('wi.applyConfirm'),
      onConfirm: () => {
        const { purchasePriceEUR, ...rest } = whatIf;
        update(valuation.id, {
          askingPriceEUR: purchasePriceEUR ?? valuation.askingPriceEUR,
          overrides: {
            ...valuation.overrides,
            ...rest,
            commodityMultipliers: { ...(valuation.overrides.commodityMultipliers ?? {}), ...(rest.commodityMultipliers ?? {}) },
          },
        });
        setWhatIf(valuation.id, {});
        toast(t('toast.copilotApplied'), 'info');
      },
    });

  return (
    <div className="grid xl:grid-cols-[1fr_1.1fr] gap-4 items-start">
      <Card className="card-pad space-y-5">
        <SectionTitle
          title={t('wi.title')}
          sub={t('wi.subtitle')}
          action={changed > 0 ? <Badge tone="info">{t('wi.changed', { n: changed })}</Badge> : undefined}
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" icon={<RotateCcw size={14} />} onClick={() => setWhatIf(valuation.id, {})} disabled={!changed}>
            {t('wi.reset')}
          </Button>
          <Button size="sm" variant="outline" icon={<TrendingUp size={14} />} onClick={() => setWhatIf(valuation.id, { ...whatIf, ...BEST_CASE })}>
            {t('wi.best')}
          </Button>
          <Button size="sm" variant="outline" icon={<TrendingDown size={14} />} onClick={() => setWhatIf(valuation.id, { ...whatIf, ...WORST_CASE })}>
            {t('wi.worst')}
          </Button>
        </div>
        {!editable && (
          <p className="text-xs text-muted flex gap-1.5"><Info size={13} className="shrink-0 mt-px" />{t('wi.readOnlyNote')}</p>
        )}

        <Group title={t('wi.group.deal')}>
          <SliderRow
            label={t('wi.purchasePrice')}
            value={whatIf.purchasePriceEUR ?? askingBase}
            base={askingBase}
            min={0}
            max={priceMax}
            step={10}
            format={fmt.eur}
            unit="€"
            onChange={(v) => set({ purchasePriceEUR: v })}
          />
          <SliderRow
            label={t('wi.targetMargin')}
            value={(whatIf.targetMargin ?? rules.targetMargin) * 100}
            base={rules.targetMargin * 100}
            min={0}
            max={60}
            step={1}
            format={(n) => `${fmt.num1(n)}%`}
            unit="%"
            onChange={(v) => set({ targetMargin: v / 100 })}
          />
        </Group>

        <Group title={t('wi.group.market')}>
          {COMMODITIES.map((c) => {
            const mult = whatIf.commodityMultipliers?.[c] ?? 1;
            const ref = valuation.market.prices[c];
            return (
              <SliderRow
                key={c}
                label={t(`wi.${c}` as TranslationKey)}
                sub={`${fmt.eur2(ref.price * mult)} ${ref.unit.replace('EUR', '')}`}
                value={(mult - 1) * 100}
                base={0}
                min={-50}
                max={50}
                step={1}
                format={(n) => fmt.signedPct(n / 100)}
                unit="%"
                onChange={(v) => setCommodity(c, 1 + v / 100)}
              />
            );
          })}
          <SliderRow
            label={t('wi.battery')}
            value={((whatIf.batteryValueMultiplier ?? 1) - 1) * 100}
            base={0}
            min={-50}
            max={50}
            step={1}
            format={(n) => fmt.signedPct(n / 100)}
            unit="%"
            onChange={(v) => set({ batteryValueMultiplier: 1 + v / 100 })}
          />
        </Group>

        <Group title={t('wi.group.parts')}>
          <SliderRow label={t('wi.resale')} value={((whatIf.resalePriceMultiplier ?? 1) - 1) * 100} base={0} min={-50} max={50} step={1} format={(n) => fmt.signedPct(n / 100)} unit="%" onChange={(v) => set({ resalePriceMultiplier: 1 + v / 100 })} />
          <SliderRow label={t('wi.sellThrough')} value={((whatIf.sellThroughMultiplier ?? 1) - 1) * 100} base={0} min={-50} max={50} step={1} format={(n) => fmt.signedPct(n / 100)} unit="%" onChange={(v) => set({ sellThroughMultiplier: 1 + v / 100 })} />
        </Group>

        <Group title={t('wi.group.costs')}>
          <SliderRow label={t('wi.labour')} value={whatIf.labourRatePerHour ?? profile.labourRatePerHour} base={profile.labourRatePerHour} min={5} max={60} step={0.5} format={fmt.eur2} unit="€/h" onChange={(v) => set({ labourRatePerHour: v })} />
          <SliderRow label={t('wi.storage')} value={((whatIf.storageMultiplier ?? 1) - 1) * 100} base={0} min={-50} max={200} step={5} format={(n) => fmt.signedPct(n / 100)} unit="%" onChange={(v) => set({ storageMultiplier: 1 + v / 100 })} />
          <SliderRow label={t('wi.transport')} value={whatIf.transportCostEUR ?? profile.transportCostEUR} base={profile.transportCostEUR} min={0} max={400} step={5} format={fmt.eur} unit="€" onChange={(v) => set({ transportCostEUR: v })} />
          <SliderRow label={t('wi.riskReserve')} value={whatIf.riskReserveMultiplier ?? rules.riskReserveMultiplier} base={rules.riskReserveMultiplier} min={0} max={2} step={0.05} format={(n) => `×${fmt.num2(n)}`} unit="×" onChange={(v) => set({ riskReserveMultiplier: v })} />
        </Group>
      </Card>

      <div className="space-y-4 xl:sticky xl:top-20">
        <Card className="card-pad">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <DecisionBadge status={baseline.recommendation.status} />
              <ArrowRight size={14} className="text-muted" />
              <DecisionBadge status={modified.recommendation.status} />
            </div>
            {decisionChanged && <Badge tone="warn">{t('wi.decisionChanged')}</Badge>}
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <div className="label">{t('common.baseline')}</div>
              <div className="text-sm font-medium mt-1">{t(`strategy.${baseline.comparison.bestId}` as TranslationKey)}</div>
            </div>
            <div>
              <div className="label">{t('wi.modified')}</div>
              <div className="text-sm font-medium mt-1">{t(`strategy.${modified.comparison.bestId}` as TranslationKey)}</div>
            </div>
          </div>
          <table className="w-full text-sm tabular">
            <thead>
              <tr className="text-[11px] text-muted text-left">
                <th className="font-medium pb-1.5" />
                <th className="font-medium pb-1.5 text-right">{t('common.baseline')}</th>
                <th className="font-medium pb-1.5 text-right">{t('wi.modified')}</th>
                <th className="font-medium pb-1.5 text-right">{t('common.variance')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const d = r.b - r.a;
                return (
                  <tr key={r.key} className="border-t border-line/50">
                    <td className="py-2 pr-2 text-xs sm:text-sm">{t(r.key)}</td>
                    <td className="py-2 text-right text-muted">{r.pct ? fmt.pct(r.a) : fmt.eur(r.a)}</td>
                    <td className="py-2 text-right font-semibold">
                      <AnimatedValue value={r.b} format={(n) => (r.pct ? fmt.pct(n) : fmt.eur(n))} />
                    </td>
                    <td className={clsx('py-2 text-right text-xs', Math.abs(d) < 0.005 ? 'text-muted' : d > 0 ? 'text-accent' : 'text-neg')}>
                      {Math.abs(d) < (r.pct ? 0.0005 : 0.5) ? '—' : r.pct ? `${d > 0 ? '+' : ''}${fmt.num1(d * 100)} pts` : fmt.signedEur(d)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        <Card className="card-pad">
          <h3 className="text-sm font-medium mb-2">{t('dec.contributionChart')}</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={chartColors.line} strokeOpacity={0.5} />
                <XAxis dataKey="name" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={(v) => fmt.eur(v)} width={72} />
                <Tooltip {...tooltipStyle} formatter={(v: number) => fmt.eur(v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine y={0} stroke={chartColors.muted} />
                <Bar dataKey={t('common.baseline')} fill={chartColors.muted} fillOpacity={0.5} radius={[5, 5, 0, 0]} isAnimationActive />
                <Bar dataKey={t('wi.modified')} fill={chartColors.accent} radius={[5, 5, 0, 0]} isAnimationActive />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="card-pad space-y-3">
          <SectionTitle title={t('wi.savedList')} />
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const n = name.trim() || t('wi.defaultName', { n: valuation.scenarios.length + 1 });
              saveScenario(valuation.id, n, whatIf);
              setName('');
              toast(t('wi.scenarioSaved'));
            }}
          >
            <input className="input" placeholder={t('wi.scenarioName')} aria-label={t('wi.scenarioName')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" variant="primary" icon={<Save size={15} />} disabled={!changed}>
              {t('wi.save')}
            </Button>
          </form>
          {valuation.scenarios.length === 0 ? (
            <p className="text-xs text-muted">{t('wi.noSaved')}</p>
          ) : (
            <ul className="divide-y divide-line/60">
              {valuation.scenarios.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{s.name}</div>
                    <div className="text-[11px] text-muted">{fmt.dateTime(s.createdAt)} · {t('wi.changed', { n: countChanges(s.overrides) })}</div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" icon={<Upload size={13} />} onClick={() => setWhatIf(valuation.id, s.overrides)}>
                      {t('wi.load')}
                    </Button>
                    <Button size="sm" variant="ghost" aria-label={t('common.delete')} onClick={() => deleteScenario(valuation.id, s.id)}>
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {editable && changed > 0 && (
            <Button variant="outline" className="w-full" onClick={applyToValuation}>
              {t('wi.applyToValuation')}
            </Button>
          )}
        </Card>
      </div>
    </div>
  );
}

function countChanges(o: ScenarioOverrides): number {
  let n = 0;
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined) continue;
    if (k === 'commodityMultipliers') n += Object.values(v as Record<string, number>).filter((m) => Math.abs(m - 1) > 1e-6).length;
    else if (['batteryValueMultiplier', 'resalePriceMultiplier', 'sellThroughMultiplier', 'storageMultiplier'].includes(k)) n += Math.abs((v as number) - 1) > 1e-6 ? 1 : 0;
    else n += 1;
  }
  return n;
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="label mb-2">{title}</h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function SliderRow({
  label,
  sub,
  value,
  base,
  min,
  max,
  step,
  format,
  unit,
  onChange,
}: {
  label: string;
  sub?: string;
  value: number;
  base: number;
  min: number;
  max: number;
  step: number;
  format: (n: number) => string;
  unit: string;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const changed = Math.abs(value - base) > step / 2;
  const id = label.replace(/\W+/g, '-').toLowerCase();
  const commit = () => {
    if (text === null) return;
    const n = parseFloat(text.replace(',', '.'));
    if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
    setText(null);
  };
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm min-w-0">
          <span className={clsx('truncate', changed && 'font-medium')}>{label}</span>
          {sub && <span className="block text-[11px] text-muted tabular">{sub}</span>}
        </label>
        <div className="flex items-center gap-1.5 shrink-0">
          {changed && (
            <button onClick={() => onChange(base)} className="text-muted hover:text-fg" aria-label={`${label}: reset`}>
              <RotateCcw size={12} />
            </button>
          )}
          <input
            aria-label={`${label} (${unit})`}
            className={clsx('h-8 w-24 rounded-lg bg-elevated/60 border border-line px-2 text-right text-xs tabular focus:outline-none focus:ring-2 focus:ring-accent2/60', changed && 'text-accent2 font-semibold')}
            value={text ?? format(value)}
            onFocus={() => setText(String(Math.round(value * 100) / 100))}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          />
        </div>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} aria-valuetext={format(value)} />
    </div>
  );
}
