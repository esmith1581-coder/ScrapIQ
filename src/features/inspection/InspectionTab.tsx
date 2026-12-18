import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import {
  Cog, Settings2, Gem, Wind, BatteryMedium, BatteryCharging, Zap, CircleDot, Cable, Cpu, DoorOpen, Lightbulb, Car, Armchair, Layers,
  AlertTriangle, ShieldAlert, Camera, ArrowRight, Info,
} from 'lucide-react';
import type { ComponentCondition, ComponentType, ComponentValuation, MaterialLine } from '../../types/domain';
import { CONDITIONS } from '../../types/domain';
import { AnimatedValue, Card, NumberInput, ProgressBar, SectionTitle } from '../../components/ui';
import { ConditionBadge, CONDITION_TONE, DecisionBadge } from '../../components/valuation/badges';
import { HOTSPOTS, VehicleIllustration } from '../../components/vehicle/VehicleIllustration';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useValuations } from '../../store/valuations';
import type { ValuationData } from '../valuation/useValuationData';
import { COMPONENT_ORDER } from '../../domain/components';

export const COMPONENT_ICONS: Record<ComponentType | 'residual', typeof Cog> = {
  engine: Cog,
  transmission: Settings2,
  catalytic_converter: Gem,
  exhaust: Wind,
  battery_12v: BatteryMedium,
  hv_battery: BatteryCharging,
  drive_motor: Zap,
  wheels: CircleDot,
  wiring: Cable,
  ecu: Cpu,
  doors: DoorOpen,
  headlights: Lightbulb,
  body_panels: Car,
  interior: Armchair,
  residual: Layers,
};

type Sel = string | 'residual';

export function InspectionTab({ data, editable }: { data: ValuationData; editable: boolean }) {
  const { t, fmt } = useI18n();
  const { vehicle, result } = data;
  const [selected, setSelected] = useState<Sel>(() => vehicle.components.find((c) => c.type === 'engine' || c.type === 'hv_battery')?.id ?? vehicle.components[0].id);
  const comps = useMemo(
    () => [...result.components].sort((a, b) => COMPONENT_ORDER.indexOf(a.type) - COMPONENT_ORDER.indexOf(b.type)),
    [result.components],
  );
  const verified = comps.filter((c) => c.condition !== 'unverified').length;
  const hotspotMap = HOTSPOTS[vehicle.diagram === 'van' ? 'van' : 'car'];
  const best = result.comparison.strategies[result.comparison.bestId];
  const conditions = Object.fromEntries(comps.map((c) => [c.type, c.condition]));

  return (
    <div className="grid xl:grid-cols-[1.5fr_1fr] gap-4 items-start">
      <div className="space-y-4 min-w-0">
        {/* live summary */}
        <Card className="px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <div className="label">{t('insp.components')}</div>
            <div className="text-sm font-semibold mt-1">{t('insp.verified', { n: verified, total: comps.length })}</div>
            <ProgressBar value={verified / comps.length} tone={verified === comps.length ? 'accent' : 'warn'} />
          </div>
          <div>
            <div className="label">{t('dec.expectedRevenue')}</div>
            <div className="text-sm font-semibold mt-1"><AnimatedValue value={best.revenue.total} format={fmt.eur} /></div>
          </div>
          <div>
            <div className="label">{t('dec.policy')}</div>
            <div className="text-sm font-semibold mt-1"><AnimatedValue value={result.recommendation.policyCeiling} format={fmt.eur} /></div>
          </div>
          <div className="flex flex-col items-start gap-1">
            <div className="label">{t(`strategy.${result.comparison.bestId}` as TranslationKey)}</div>
            <DecisionBadge status={result.recommendation.status} />
          </div>
        </Card>

        <Card className="card-pad">
          <SectionTitle title={t('insp.title')} sub={t('insp.hint')} />
          <div className="relative mx-auto max-w-3xl" aria-label={t('insp.diagram')} role="group">
            <VehicleIllustration
              body={vehicle.spec.bodyStyle}
              diagram={vehicle.diagram}
              color={vehicle.color}
              damage={vehicle.damage}
              conditions={conditions}
              className="w-full text-fg opacity-90"
            />
            {[...comps.map((c) => ({ key: c.componentId, type: c.type as ComponentType | 'residual', cond: c.condition as ComponentCondition | null })), { key: 'residual', type: 'residual' as const, cond: null }].map((h) => {
              const pos = hotspotMap[h.type];
              if (!pos) return null;
              const tone = h.cond === null ? 'info' : h.cond === 'unverified' ? 'warn' : ['damaged', 'nonfunctional', 'missing'].includes(h.cond) ? 'neg' : 'accent';
              const isSel = selected === h.key;
              return (
                <button
                  key={h.key}
                  onClick={() => setSelected(h.key)}
                  aria-pressed={isSel}
                  aria-label={`${t(`comp.${h.type}` as TranslationKey)}${h.cond ? `: ${t(`cond.${h.cond}` as TranslationKey)}` : ''}`}
                  title={t(`comp.${h.type}` as TranslationKey)}
                  className="absolute -translate-x-1/2 -translate-y-1/2 h-7 w-7 sm:h-8 sm:w-8 flex items-center justify-center group"
                  style={{ left: `${(pos[0] / 400) * 100}%`, top: `${(pos[1] / 170) * 100}%` }}
                >
                  <span
                    className={clsx(
                      'absolute inset-1 rounded-full hotspot-ring',
                      tone === 'accent' && 'bg-accent/40',
                      tone === 'warn' && 'bg-warn/40',
                      tone === 'neg' && 'bg-neg/40',
                      tone === 'info' && 'bg-accent2/40',
                    )}
                  />
                  <span
                    className={clsx(
                      'relative h-4 w-4 sm:h-[18px] sm:w-[18px] rounded-full border-2 border-white shadow-md transition',
                      tone === 'accent' && 'bg-accent',
                      tone === 'warn' && 'bg-warn',
                      tone === 'neg' && 'bg-neg',
                      tone === 'info' && 'bg-accent2',
                      isSel && 'scale-125 ring-4 ring-fg/30',
                    )}
                  />
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 justify-center mt-2 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-accent" />{t('insp.legend.verified')}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-warn" />{t('insp.legend.unverified')}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-neg" />{t('insp.legend.issue')}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-accent2" />{t('comp.residual')}</span>
          </div>
          <p className="text-[11px] text-muted mt-3 flex items-center gap-1.5 justify-center">
            <Camera size={12} /> {t('insp.photoNote')}
          </p>
        </Card>

        {/* Detail on small screens */}
        <div className="xl:hidden">
          <DetailPanel data={data} selected={selected} editable={editable} />
        </div>

        <Card className="card-pad">
          <SectionTitle title={t('insp.components')} sub={t('insp.verified', { n: verified, total: comps.length })} />
          <div className="grid sm:grid-cols-2 gap-2">
            {comps.map((c) => {
              const Icon = COMPONENT_ICONS[c.type];
              const val = c.hybridSelected ? c.expectedPartRevenue : c.materialValue;
              return (
                <button
                  key={c.componentId}
                  onClick={() => setSelected(c.componentId)}
                  aria-pressed={selected === c.componentId}
                  className={clsx(
                    'flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                    selected === c.componentId ? 'border-accent/60 bg-accent/5' : 'border-line/70 hover:bg-elevated/40',
                  )}
                >
                  <span className="h-9 w-9 rounded-lg bg-elevated flex items-center justify-center shrink-0">
                    <Icon size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium truncate">{t(`comp.${c.type}` as TranslationKey)}</span>
                    <span className="block text-[11px] text-muted truncate">
                      {c.hybridSelected ? t('insp.routePart') : t('insp.routeScrap')}
                    </span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="block text-sm font-semibold tabular">{fmt.eur(val)}</span>
                    <ConditionBadge condition={c.condition} />
                  </span>
                </button>
              );
            })}
            <button
              onClick={() => setSelected('residual')}
              className={clsx(
                'flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                selected === 'residual' ? 'border-accent/60 bg-accent/5' : 'border-line/70 hover:bg-elevated/40',
              )}
            >
              <span className="h-9 w-9 rounded-lg bg-elevated flex items-center justify-center shrink-0">
                <Layers size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium truncate">{t('comp.residual')}</span>
                <span className="block text-[11px] text-muted">{fmt.num(result.residualWeightKg)} kg</span>
              </span>
              <span className="text-sm font-semibold tabular">{fmt.eur(result.residualMaterialLines.reduce((s, l) => s + l.value, 0))}</span>
            </button>
          </div>
        </Card>
      </div>

      <div className="hidden xl:block sticky top-20">
        <DetailPanel data={data} selected={selected} editable={editable} />
      </div>
    </div>
  );
}

function DetailPanel({ data, selected, editable }: { data: ValuationData; selected: Sel; editable: boolean }) {
  const { t, fmt } = useI18n();
  const setComponent = useValuations((s) => s.setComponent);
  const { valuation, vehicle, result, input } = data;
  if (selected === 'residual') {
    const total = result.residualMaterialLines.reduce((s, l) => s + l.value, 0);
    return (
      <Card className="card-pad space-y-4">
        <Header type="residual" />
        <p className="text-sm text-muted">{t('compdesc.residual')}</p>
        <div className="grid grid-cols-2 gap-3">
          <Stat label={t('insp.residualWeight')} value={`${fmt.num(result.residualWeightKg)} kg`} />
          <Stat label={t('insp.materialValue')} value={fmt.eur(total)} />
        </div>
        <MaterialsTable lines={result.residualMaterialLines} />
      </Card>
    );
  }
  const c = result.components.find((x) => x.componentId === selected);
  const def = vehicle.components.find((x) => x.id === selected);
  if (!c || !def) return null;
  const state = valuation.componentStates[c.componentId] ?? { condition: def.condition };
  const rate = input.assumptions.overrides.labourRatePerHour ?? input.assumptions.countryProfile.labourRatePerHour;
  const setCond = (condition: ComponentCondition) => setComponent(valuation.id, c.componentId, { ...state, condition });
  const isCat = c.type === 'catalytic_converter';
  const pgmDefault = Object.fromEntries(def.materials.filter((m) => ['platinum', 'palladium', 'rhodium'].includes(m.material)).map((m) => [m.material, m.quantity])) as Record<'platinum' | 'palladium' | 'rhodium', number>;
  const pgm = state.pgmOverride ?? pgmDefault;

  return (
    <Card className="card-pad space-y-4 animate-fadein" key={c.componentId}>
      <Header type={c.type} condition={c.condition} />
      <p className="text-sm text-muted">{t(`compdesc.${c.type}` as TranslationKey)}</p>

      <fieldset>
        <legend className="label mb-2">{t('insp.condition')}</legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-4 gap-1.5" role="radiogroup" aria-label={t('insp.condition')}>
          {CONDITIONS.map((cond) => {
            const active = c.condition === cond;
            const tone = CONDITION_TONE[cond];
            return (
              <button
                key={cond}
                role="radio"
                aria-checked={active}
                disabled={!editable}
                onClick={() => setCond(cond)}
                className={clsx(
                  'h-9 rounded-lg text-xs font-medium border transition disabled:opacity-60 disabled:cursor-not-allowed',
                  active
                    ? clsx(
                        'border-transparent',
                        tone === 'accent' && 'bg-accent text-onaccent',
                        tone === 'warn' && 'bg-warn text-black',
                        tone === 'neg' && 'bg-neg text-white',
                        tone === 'info' && 'bg-accent2 text-black',
                      )
                    : 'border-line hover:bg-elevated',
                )}
              >
                {t(`cond.${cond}` as TranslationKey)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Notes c={c} hazardous={!!def.hazardous} hasResale={!!def.resale} presenceP={input.assumptions.rules.unverifiedPresenceProbability} />

      <div className="grid grid-cols-2 gap-3">
        <Stat label={t('insp.presence')} value={t(`presence.${c.presence}` as TranslationKey)} />
        <Stat label={t('insp.weight')} value={`${fmt.num(def.weightKg)} kg · ${def.units} ${t('insp.units').toLowerCase()}`} />
        <Stat label={t('insp.materialValue')} value={fmt.eur(c.materialValue)} strong />
        <Stat label={t('insp.resaleValue')} value={c.resaleEligible ? fmt.eur(c.adjustedResale) : t('common.na')} strong />
        <Stat label={t('insp.demand')} value={t(`demand.${c.demandLevel}` as TranslationKey)} />
        <Stat label={t('insp.sellProb')} value={c.resaleEligible ? fmt.pct(c.sellProbability) : t('common.na')} />
        <Stat label={t('insp.timeToSale')} value={c.resaleEligible ? t('common.days', { n: Math.round(c.daysToSale) }) : t('common.na')} />
        <Stat label={t('insp.expectedPart')} value={c.resaleEligible ? fmt.eur(c.expectedPartRevenue) : t('common.na')} />
        <Stat label={t('insp.removal')} value={`${fmt.num1(def.removalHours)} h · ${fmt.eur(def.removalHours * rate)}`} />
        <Stat label={t('insp.processing')} value={c.resaleEligible ? fmt.eur(c.partCosts.processing + c.partCosts.storage + c.partCosts.salesHandling) : fmt.eur(c.scrapSeparateCost)} />
      </div>

      <div>
        <div className="flex justify-between items-center">
          <span className="label">{t('insp.confidence')}</span>
          <span className="text-xs tabular">{fmt.pct(c.confidence)}</span>
        </div>
        <ProgressBar value={c.confidence} tone={c.confidence > 0.7 ? 'accent' : c.confidence > 0.5 ? 'info' : 'warn'} />
      </div>

      <div className="rounded-xl bg-elevated/50 p-3 text-sm">
        <div className="label mb-1">{t('insp.hybridRoute')}</div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">{c.hybridSelected ? t('insp.routePart') : t('insp.routeScrap')}</span>
          <span className={clsx('tabular text-xs font-semibold', c.incremental < 0 ? 'text-neg' : 'text-accent')}>
            {t('dec.incremental')}: {fmt.signedEur(c.incremental)}
          </span>
        </div>
        <p className="text-xs text-muted mt-1">
          {t(`reason.${c.hybridReason}` as TranslationKey, {
            amount: fmt.eur(Math.abs(c.incremental)),
            min: fmt.eur(input.assumptions.rules.hybridMinIncrementEUR),
          })}
        </p>
      </div>

      {isCat && c.presence !== 'missing' && (
        <div className="rounded-xl border border-warn/30 bg-warn/5 p-3 space-y-2">
          <div className="label">{t('insp.pgm')}</div>
          <div className="grid grid-cols-3 gap-2">
            {(['platinum', 'palladium', 'rhodium'] as const).map((m) => (
              <div key={m}>
                <div className="text-[11px] text-muted mb-1">{t(`mat.${m}` as TranslationKey)}</div>
                <NumberInput
                  value={pgm[m] ?? 0}
                  min={0}
                  max={30}
                  step={0.1}
                  suffix="g"
                  disabled={!editable}
                  ariaLabel={`${t(`mat.${m}` as TranslationKey)} (g)`}
                  onCommit={(n) => setComponent(valuation.id, c.componentId, { ...state, pgmOverride: { ...pgm, [m]: n } })}
                />
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted">{t('insp.pgmNote')}</p>
          {state.pgmOverride && editable && (
            <button className="text-xs text-accent2 font-medium" onClick={() => setComponent(valuation.id, c.componentId, { condition: state.condition })}>
              {t('insp.pgmReset')}
            </button>
          )}
        </div>
      )}

      <div>
        <div className="label mb-1.5">{t('insp.materials')}</div>
        <MaterialsTable lines={c.materialLines} />
      </div>

      <div className="text-[11px] text-muted space-y-1">
        <div className="label">{t('insp.assumptions')}</div>
        {def.resale && <p>• {t('pd.avgPrice')}: {fmt.eur(def.resale.basePriceEUR)} · {t('pd.sellThrough')}: {fmt.pct(def.resale.baseSellThrough)} · {t('pd.timeToSale')}: {t('common.days', { n: def.resale.baseDaysToSale })}</p>}
        <p>• {t('fin.labour')}: {fmt.eur2(rate)}</p>
        <p>• {t('common.simulated')}: {t('pd.disclaimer')}</p>
      </div>

      <Link to={`/valuations/${valuation.id}/decision`} className="inline-flex items-center gap-1 text-sm text-accent font-medium">
        {t('insp.goDecision')} <ArrowRight size={14} />
      </Link>
    </Card>
  );
}

function Header({ type, condition }: { type: ComponentType | 'residual'; condition?: ComponentCondition }) {
  const { t } = useI18n();
  const Icon = COMPONENT_ICONS[type];
  return (
    <div className="flex items-center gap-3">
      <span className="h-11 w-11 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
        <Icon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold truncate">{t(`comp.${type}` as TranslationKey)}</h3>
        {type !== 'residual' && <div className="text-xs text-muted">{t(`cat.${categoryOf(type)}` as TranslationKey)}</div>}
      </div>
      {condition && <ConditionBadge condition={condition} />}
    </div>
  );
}

function categoryOf(type: ComponentType) {
  return ({ engine: 'drivetrain', transmission: 'drivetrain', drive_motor: 'drivetrain', catalytic_converter: 'emissions', exhaust: 'emissions', battery_12v: 'electrical', hv_battery: 'electrical', wiring: 'electrical', ecu: 'electrical', wheels: 'chassis', doors: 'body', headlights: 'body', body_panels: 'body', interior: 'interior' } as const)[type];
}

function Notes({ c, hazardous, hasResale, presenceP }: { c: ComponentValuation; hazardous: boolean; hasResale: boolean; presenceP: number }) {
  const { t, fmt } = useI18n();
  const notes: { icon: typeof Info; text: string; tone: 'warn' | 'neg' | 'info' }[] = [];
  if (c.condition === 'missing') notes.push({ icon: AlertTriangle, text: t('insp.missingNote'), tone: 'neg' });
  if (c.condition === 'unverified') notes.push({ icon: Info, text: t('insp.unverifiedNote', { p: fmt.pct(presenceP) }), tone: 'warn' });
  if (hazardous && c.hybridReason === 'safety') notes.push({ icon: ShieldAlert, text: t('insp.safetyBlocked'), tone: 'neg' });
  if (!hasResale) notes.push({ icon: Info, text: t('insp.noMarket'), tone: 'info' });
  if (c.type === 'catalytic_converter') notes.push({ icon: Camera, text: t('warn.converter_estimate'), tone: 'warn' });
  if (!notes.length) return null;
  return (
    <div className="space-y-1.5">
      {notes.map((n) => (
        <p
          key={n.text}
          className={clsx(
            'text-xs rounded-lg px-2.5 py-2 flex gap-2',
            n.tone === 'warn' && 'bg-warn/10 text-warn',
            n.tone === 'neg' && 'bg-neg/10 text-neg',
            n.tone === 'info' && 'bg-accent2/10 text-accent2',
          )}
        >
          <n.icon size={14} className="shrink-0 mt-px" />
          {n.text}
        </p>
      ))}
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted truncate" title={label}>{label}</div>
      <div className={clsx('text-sm tabular truncate', strong && 'font-semibold')}>{value}</div>
    </div>
  );
}

function MaterialsTable({ lines }: { lines: MaterialLine[] }) {
  const { t, fmt } = useI18n();
  const shown = lines.filter((l) => l.quantity > 0);
  if (!shown.length) return <p className="text-xs text-muted">{t('common.none')}</p>;
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-xs tabular">
        <thead className="text-muted">
          <tr className="text-left">
            <th className="font-medium px-1 py-1">{t('mk.tab.commodities')}</th>
            <th className="font-medium px-1 py-1 text-right">{t('common.qty')}</th>
            <th className="font-medium px-1 py-1 text-right">{t('insp.localPrice')}</th>
            <th className="font-medium px-1 py-1 text-right">{t('common.total')}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((l) => (
            <tr key={l.material} className="border-t border-line/50">
              <td className="px-1 py-1.5">{t(`mat.${l.material}` as TranslationKey)}</td>
              <td className="px-1 py-1.5 text-right">{fmt.num2(l.quantity)} {l.unit}</td>
              <td className="px-1 py-1.5 text-right">{fmt.eur2(l.localPricePerUnit)}/{l.unit}</td>
              <td className="px-1 py-1.5 text-right font-medium">{fmt.eur2(l.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

