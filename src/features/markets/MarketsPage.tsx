import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Pause, Play, RefreshCw, RotateCcw, TrendingDown, TrendingUp, Database } from 'lucide-react';
import type { CommodityId, ComponentCategory, CountryCode, MarketScenarioId } from '../../types/domain';
import { Badge, Button, Card, PageHeader, SectionTitle, Segmented, Select, SimulatedBadge } from '../../components/ui';
import { Sparkline } from '../../components/charts/Sparkline';
import { axisProps, chartColors, tooltipStyle } from '../../components/charts/theme';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useLiveSnapshot, useMarket } from '../../store/market';
import { useSettings } from '../../store/settings';
import { useUI } from '../../store/ui';
import { CHART_RANGES, priceHistory, type ChartRange } from '../../services/market-simulation';
import { COMMODITY_IDS, MARKET_SCENARIOS } from '../../data/market-data';
import { COUNTRY_CODES } from '../../data/country-profiles';
import { DEMO_VEHICLES } from '../../data/demo-vehicles';
import { partsMarketFor } from '../../domain/parts-market';
import { pricePerQuantityUnit } from '../../domain/units';

type Tab = 'commodities' | 'parts' | 'countries';

export function MarketsPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('commodities');
  return (
    <div>
      <PageHeader title={t('mk.title')} sub={t('mk.subtitle')} actions={<SimulatedBadge />} />
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        className="mb-4"
        options={[
          { value: 'commodities', label: t('mk.tab.commodities') },
          { value: 'parts', label: t('mk.tab.parts') },
          { value: 'countries', label: t('mk.tab.countries') },
        ]}
      />
      {tab === 'commodities' && <Commodities />}
      {tab === 'parts' && <PartsDemand />}
      {tab === 'countries' && <Countries />}
    </div>
  );
}

export function MarketControls() {
  const { t } = useI18n();
  const scenario = useMarket((s) => s.scenario);
  const paused = useMarket((s) => s.paused);
  const setScenario = useMarket((s) => s.setScenario);
  const setPaused = useMarket((s) => s.setPaused);
  const refresh = useMarket((s) => s.refresh);
  const reset = useMarket((s) => s.reset);
  const confirm = useUI((s) => s.requestConfirm);
  const toast = useUI((s) => s.toast);
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-[220px]">
        <label htmlFor="mk-scen" className="label">{t('mk.scenario')}</label>
        <Select<MarketScenarioId>
          id="mk-scen"
          className="mt-1"
          value={scenario}
          onChange={(s) => {
            setScenario(s);
            toast(t(`scen.${s}` as TranslationKey), 'info');
          }}
          options={MARKET_SCENARIOS.map((s) => ({ value: s.id, label: t(`scen.${s.id}` as TranslationKey) }))}
        />
      </div>
      <Button icon={paused ? <Play size={15} /> : <Pause size={15} />} onClick={() => setPaused(!paused)}>
        {paused ? t('mk.resume') : t('mk.pause')}
      </Button>
      <Button icon={<RefreshCw size={15} />} onClick={refresh}>{t('mk.refresh')}</Button>
      <Button variant="ghost" icon={<RotateCcw size={15} />} onClick={() => confirm({ title: t('mk.resetMarket'), text: t('mk.resetConfirm'), onConfirm: () => { reset(); toast(t('toast.reset')); } })}>
        {t('mk.resetMarket')}
      </Button>
    </div>
  );
}

function Commodities() {
  const { t, fmt } = useI18n();
  const snap = useLiveSnapshot();
  const scenario = useMarket((s) => s.scenario);
  const tick = useMarket((s) => s.tick);
  const country = useSettings((s) => s.company.country);
  const profile = useSettings((s) => s.countries[country]);
  const [sel, setSel] = useState<CommodityId>('palladium');
  const [range, setRange] = useState<ChartRange>('30d');
  const now = new Date(snap.takenAt);
  const series = useMemo(() => priceHistory(sel, range, scenario, tick, now), [sel, range, scenario, tick, snap.takenAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = snap.prices[sel];
  const first = series[0].price;
  const rangeChange = (p.price - first) / first;
  const realization = profile.realization[sel] ?? 1;
  const localUnit = p.unit === 'EUR/ozt' ? 'g' : 'kg';
  const local = pricePerQuantityUnit(p.price, p.unit, localUnit) * realization;

  return (
    <div className="space-y-4">
      <Card className="card-pad flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <MarketControls />
        <div className="flex flex-wrap gap-4 text-sm">
          <div>
            <div className="label">{t('mk.fx')}</div>
            <div className="tabular font-semibold mt-1">{fmt.num2(snap.usdPerEur)}</div>
          </div>
          <div>
            <div className="label">{t('mk.partsIndex')}</div>
            <div className="tabular font-semibold mt-1">{fmt.num2(snap.partsPriceIndex)}</div>
          </div>
          <div>
            <div className="label">{t('mk.sellIndex')}</div>
            <div className="tabular font-semibold mt-1">{fmt.num2(snap.partsSellThroughIndex)}</div>
          </div>
        </div>
      </Card>

      <div className="grid xl:grid-cols-[1fr_1.4fr] gap-4 items-start">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {COMMODITY_IDS.map((id) => {
            const c = snap.prices[id];
            const up = c.changePct24h >= 0;
            const hist = priceHistory(id, '24h', scenario, tick, now).map((h) => h.price);
            return (
              <button
                key={id}
                onClick={() => setSel(id)}
                aria-pressed={sel === id}
                className={clsx('card p-3 text-left transition', sel === id ? 'border-accent2/70 bg-accent2/5' : 'hover:border-line')}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{t(`mat.${id}` as TranslationKey)}</div>
                    <div className="text-[11px] text-muted">{c.unit}</div>
                  </div>
                  <Sparkline data={hist} width={64} height={24} />
                </div>
                <div className="flex items-end justify-between mt-2">
                  <span className="text-lg font-semibold tabular">{fmt.eur2(c.price)}</span>
                  <span className={clsx('text-xs tabular inline-flex items-center gap-0.5', up ? 'text-accent' : 'text-neg')}>
                    {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {fmt.signedPct(c.changePct24h / 100)}
                  </span>
                </div>
              </button>
            );
          })}
          <p className="sm:col-span-2 text-[11px] text-muted">{t('mk.batteryNote')}</p>
        </div>

        <Card className="card-pad xl:sticky xl:top-20">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold">{t(`mat.${sel}` as TranslationKey)}</h2>
              <div className="text-3xl font-semibold tabular mt-1">{fmt.eur2(p.price)}</div>
              <div className="text-xs text-muted">{t('mk.reference')} · {t('mk.perUnit', { unit: p.unit.replace('EUR/', '') })}</div>
            </div>
            <div className="text-right">
              <Badge tone={rangeChange >= 0 ? 'accent' : 'neg'}>{fmt.signedPct(rangeChange)} · {t(`mk.range.${range}` as TranslationKey)}</Badge>
              <div className="text-[11px] text-muted mt-1.5">{t('mk.updated', { time: fmt.dateTime(p.timestamp) })}</div>
              <div className="text-[11px] text-muted inline-flex items-center gap-1"><Database size={10} />{t('mk.source')}</div>
            </div>
          </div>
          <Segmented<ChartRange> size="sm" className="mt-4" value={range} onChange={setRange} options={CHART_RANGES.map((r) => ({ value: r, label: t(`mk.range.${r}` as TranslationKey) }))} />
          <div className="h-64 mt-3">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mkfill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor={chartColors.accent2} stopOpacity={0.35} />
                    <stop offset="1" stopColor={chartColors.accent2} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={chartColors.line} strokeOpacity={0.5} />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  {...axisProps}
                  tickFormatter={(v) => (range === '24h' ? fmt.time(new Date(v).toISOString()).slice(0, 5) : fmt.date(new Date(v).toISOString()).replace(/,? \d{4}$/, ''))}
                  minTickGap={40}
                />
                <YAxis {...axisProps} domain={['auto', 'auto']} width={70} tickFormatter={(v) => fmt.eur2(v)} />
                <Tooltip {...tooltipStyle} labelFormatter={(v) => fmt.dateTime(new Date(v as number).toISOString())} formatter={(v: number) => [fmt.eur2(v), t(`mat.${sel}` as TranslationKey)]} />
                <Area type="monotone" dataKey="price" stroke={chartColors.accent2} strokeWidth={2} fill="url(#mkfill)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-sm">
            <div>
              <div className="label">{t('mk.local', { country: t(`country.${country}` as TranslationKey) })}</div>
              <div className="tabular font-semibold mt-1">{fmt.eur2(local)} / {localUnit}</div>
            </div>
            <div>
              <div className="label">{t('pol.realization')}</div>
              <div className="tabular font-semibold mt-1">{fmt.pct(realization)}</div>
            </div>
            <div>
              <div className="label">{t('mk.change')}</div>
              <div className={clsx('tabular font-semibold mt-1', p.changePct24h >= 0 ? 'text-accent' : 'text-neg')}>{fmt.signedPct(p.changePct24h / 100)}</div>
            </div>
          </div>
          <p className="text-[11px] text-muted mt-4">{t('mk.disclaimer')}</p>
        </Card>
      </div>
    </div>
  );
}

const CATEGORIES: ComponentCategory[] = ['drivetrain', 'electrical', 'chassis', 'body', 'interior'];

function PartsDemand() {
  const { t, fmt } = useI18n();
  const countries = useSettings((s) => s.countries);
  const snap = useLiveSnapshot();
  const [country, setCountry] = useState<CountryCode>('LV');
  const [cat, setCat] = useState<ComponentCategory | 'all'>('drivetrain');
  const rows = DEMO_VEHICLES.flatMap((v) =>
    CATEGORIES.filter((c) => cat === 'all' || c === cat).flatMap((category) => {
      const comps = v.components.filter((c) => c.category === category && c.resale);
      if (!comps.length) return [];
      const per = COUNTRY_CODES.map((code) => ({ code, pm: partsMarketFor(countries[code], v.spec.make, v.spec.model, category) }));
      const pm = per.find((x) => x.code === country)!.pm;
      const avgPrice = (comps.reduce((s, c) => s + c.resale!.basePriceEUR, 0) / comps.length) * pm.priceFactor * snap.partsPriceIndex;
      const sell = Math.min(0.95, (comps.reduce((s, c) => s + c.resale!.baseSellThrough, 0) / comps.length) * pm.sellThroughFactor * snap.partsSellThroughIndex);
      const days = (comps.reduce((s, c) => s + c.resale!.baseDaysToSale, 0) / comps.length) * pm.daysFactor;
      return [{ key: `${v.id}-${category}`, v, category, pm, avgPrice, sell, days, per }];
    }),
  );
  const tone = (l: string) => (l === 'very_high' ? 'accent' : l === 'high' ? 'info' : l === 'medium' ? 'warn' : 'neg') as 'accent' | 'info' | 'warn' | 'neg';
  return (
    <Card className="card-pad">
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <div className="w-44">
          <label className="label" htmlFor="pd-country">{t('common.country')}</label>
          <Select<CountryCode> id="pd-country" className="mt-1" value={country} onChange={setCountry} options={COUNTRY_CODES.map((c) => ({ value: c, label: t(`country.${c}` as TranslationKey) }))} />
        </div>
        <div className="w-44">
          <label className="label" htmlFor="pd-cat">{t('pd.filterCategory')}</label>
          <Select<ComponentCategory | 'all'> id="pd-cat" className="mt-1" value={cat} onChange={setCat} options={[{ value: 'all', label: t('vals.filter.all') }, ...CATEGORIES.map((c) => ({ value: c, label: t(`cat.${c}` as TranslationKey) }))]} />
        </div>
        <p className="text-[11px] text-muted flex-1 min-w-[200px]">{t('pd.disclaimer')}</p>
      </div>
      <div className="overflow-x-auto scrollbar-thin -mx-2">
        <table className="w-full text-sm min-w-[760px]">
          <thead className="text-xs text-muted text-left">
            <tr>
              <th className="font-medium px-2 py-2">{t('pd.make')}</th>
              <th className="font-medium px-2 py-2">{t('pd.category')}</th>
              <th className="font-medium px-2 py-2">{t('pd.demand')}</th>
              <th className="font-medium px-2 py-2 text-right">{t('pd.avgPrice')}</th>
              <th className="font-medium px-2 py-2 text-right">{t('pd.sellThrough')}</th>
              <th className="font-medium px-2 py-2 text-right">{t('pd.timeToSale')}</th>
              <th className="font-medium px-2 py-2">{t('mk.tab.countries')}</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line/50">
                <td className="px-2 py-2 font-medium">{r.v.spec.make} {r.v.spec.model}</td>
                <td className="px-2 py-2 text-muted">{t(`cat.${r.category}` as TranslationKey)}</td>
                <td className="px-2 py-2"><Badge tone={tone(r.pm.demandLevel)}>{t(`demand.${r.pm.demandLevel}` as TranslationKey)}</Badge></td>
                <td className="px-2 py-2 text-right">{fmt.eur(r.avgPrice)}</td>
                <td className="px-2 py-2 text-right">{fmt.pct(r.sell)}</td>
                <td className="px-2 py-2 text-right">{t('common.days', { n: Math.round(r.days) })}</td>
                <td className="px-2 py-2">
                  <div className="flex gap-1">
                    {r.per.map((x) => (
                      <span key={x.code} className={clsx('chip', x.code === country ? 'bg-fg text-bg' : 'bg-elevated text-muted')} title={`${t(`country.${x.code}` as TranslationKey)}: ${t(`demand.${x.pm.demandLevel}` as TranslationKey)}`}>
                        {x.code} {fmt.num2(x.pm.priceFactor)}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Countries() {
  const { t, fmt } = useI18n();
  const countries = useSettings((s) => s.countries);
  const snap = useLiveSnapshot();
  const steel = snap.prices.steel;
  const rows: { key: TranslationKey; f: (c: CountryCode) => string }[] = [
    { key: 'cc.labour', f: (c) => `${fmt.eur2(countries[c].labourRatePerHour)}/h` },
    { key: 'cc.transport', f: (c) => fmt.eur(countries[c].transportCostEUR) },
    { key: 'cc.depollution', f: (c) => fmt.eur(countries[c].depollutionCostEUR) },
    { key: 'cc.steelLocal', f: (c) => `${fmt.eur(steel.price * countries[c].realization.steel)}/t` },
    { key: 'cc.partsFactor', f: (c) => fmt.num2(countries[c].partsPriceFactor) },
    { key: 'cc.days', f: (c) => fmt.num2(countries[c].daysToSaleFactor) },
    { key: 'cc.cap', f: (c) => fmt.eur(countries[c].policy.maxPurchaseCapEUR) },
  ];
  return (
    <Card className="card-pad">
      <SectionTitle title={t('mk.tab.countries')} sub={t('pd.disclaimer')} />
      <div className="overflow-x-auto -mx-2">
        <table className="w-full text-sm min-w-[480px] tabular">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="font-medium px-2 py-2" />
              {COUNTRY_CODES.map((c) => (
                <th key={c} className="font-medium px-2 py-2 text-right">{t(`country.${c}` as TranslationKey)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line/50">
                <td className="px-2 py-2 text-muted">{t(r.key)}</td>
                {COUNTRY_CODES.map((c) => (
                  <td key={c} className="px-2 py-2 text-right">{r.f(c)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
