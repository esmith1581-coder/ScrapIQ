import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Camera, ScanLine, ArrowRight, PlayCircle, ClipboardList, Handshake, TrendingUp, TrendingDown, Presentation } from 'lucide-react';
import clsx from 'clsx';
import { Badge, Card, EmptyState, Metric, SectionTitle, SimulatedBadge } from '../../components/ui';
import { DecisionBadge, TxBadge } from '../../components/valuation/badges';
import { Sparkline } from '../../components/charts/Sparkline';
import { axisProps, chartColors, tooltipStyle } from '../../components/charts/theme';
import { VehicleIllustration } from '../../components/vehicle/VehicleIllustration';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useValuations } from '../../store/valuations';
import { useTransactions } from '../../store/transactions';
import { useLiveContext, useSettings } from '../../store/settings';
import { useMarket, useLiveSnapshot } from '../../store/market';
import { usePrefs } from '../../store/prefs';
import { priceHistory } from '../../services/market-simulation';
import { computeVariance } from '../../services/transactions';
import { summarize } from '../valuation/useValuationData';
import { DEMO_VEHICLES, getDemoVehicle } from '../../data/demo-vehicles';
import { useLoadScenario } from '../demo/useLoadScenario';
import type { CommodityId } from '../../types/domain';

const SUMMARY: CommodityId[] = ['platinum', 'palladium', 'rhodium', 'copper', 'aluminium', 'steel'];

export function HomePage() {
  const { t, fmt } = useI18n();
  const navigate = useNavigate();
  const valuations = useValuations((s) => s.valuations);
  const txs = useTransactions((s) => s.transactions);
  const live = useLiveContext();
  const company = useSettings((s) => s.company);
  const snapshot = useLiveSnapshot();
  const scenario = useMarket((s) => s.scenario);
  const tick = useMarket((s) => s.tick);
  const paused = useMarket((s) => s.paused);
  const demoMode = usePrefs((s) => s.demoMode);
  const loadScenario = useLoadScenario();

  const pending = txs.filter((x) => x.status === 'offered' || x.status === 'negotiating');
  const accepted = txs.filter((x) => x.status === 'accepted');
  const inRecovery = accepted.filter((x) => x.recovery?.stage !== 'completed');
  const completed = accepted.filter((x) => x.recovery?.stage === 'completed' && x.baseline);
  const committed = accepted.reduce((s, x) => s + (x.agreedPriceEUR ?? 0), 0);
  const expectedFromAccepted = inRecovery.reduce((s, x) => s + (x.baseline?.expectedContribution ?? 0), 0);

  const activity = useMemo(() => {
    const now = Date.now();
    const weeks = Array.from({ length: 6 }, (_, i) => {
      const end = now - (5 - i) * 7 * 86400_000;
      return { start: end - 7 * 86400_000, end, label: fmt.date(new Date(end).toISOString()).replace(/,? \d{4}$/, '') };
    });
    return weeks.map((w) => {
      let offers = 0;
      let acceptedN = 0;
      for (const x of txs)
        for (const e of x.events) {
          const ts = new Date(e.at).getTime();
          if (ts > w.start && ts <= w.end) {
            if (e.type === 'offered') offers++;
            if (e.type === 'accepted') acceptedN++;
          }
        }
      return { week: w.label, [t('home.kpi.openOffers')]: offers, [t('home.kpi.accepted')]: acceptedN };
    });
  }, [txs, fmt, t]);

  const variance = completed.map((x) => ({ x, v: computeVariance(x.baseline!, x.recovery!) }));
  const varianceChart = variance.map(({ x, v }) => ({
    name: x.vehicleLabel.replace(/ \d{4}$/, ''),
    [t('common.estimated')]: Math.round(v.expectedContribution),
    [t('common.actual')]: Math.round(v.realizedContribution),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted">{t('brand.poweredBy')}</p>
          <h1 className="text-2xl font-semibold tracking-tight mt-0.5">{t('home.title')}</h1>
          <p className="text-sm text-muted mt-1">
            {company.name} · {t('home.subtitle', { country: t(`country.${company.country}` as TranslationKey), currency: company.currency })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SimulatedBadge />
          <Badge tone={paused ? 'warn' : 'accent'}>
            {t('home.marketStatus')}: {paused ? t('home.marketPaused') : t('home.marketRunning')}
          </Badge>
        </div>
      </div>

      {/* Hero CTA */}
      <Card className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-accent/10 via-transparent to-accent2/10 pointer-events-none" />
        <div className="relative grid md:grid-cols-[1.2fr_1fr] gap-4 p-5 sm:p-6 items-center">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold tracking-tight">{t('home.ctaTitle')}</h2>
            <p className="text-sm text-muted mt-1.5 max-w-md">{t('home.ctaText')}</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <button onClick={() => navigate('/valuations/new?method=photo')} className="h-11 px-4 rounded-xl bg-accent text-onaccent font-semibold text-sm inline-flex items-center gap-2 shadow-lg shadow-accent/20 hover:brightness-110">
                <Camera size={18} /> {t('id.method.photo')}
              </button>
              <button onClick={() => navigate('/valuations/new?method=vin')} className="h-11 px-4 rounded-xl bg-elevated font-semibold text-sm inline-flex items-center gap-2 hover:bg-line/70">
                <ScanLine size={18} /> {t('id.method.vin')}
              </button>
            </div>
          </div>
          <VehicleIllustration body="estate" diagram="car" color="#4B6A88" className="w-full max-w-md mx-auto text-fg" title="ScrapIQ" />
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="card-pad">
          <Metric label={t('home.kpi.valuations')} value={valuations.length} format={fmt.num} />
        </Card>
        <Card className="card-pad">
          <Metric label={t('home.kpi.openOffers')} value={pending.length} format={fmt.num} />
        </Card>
        <Card className="card-pad">
          <Metric label={t('home.kpi.accepted')} value={accepted.length} format={fmt.num} />
        </Card>
        <Card className="card-pad">
          <Metric label={t('home.kpi.committed')} value={committed} format={fmt.eur} />
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        {/* Commodity summary */}
        <Card className="card-pad lg:col-span-1">
          <SectionTitle
            title={t('home.commodities')}
            sub={t('mk.updated', { time: fmt.time(snapshot.takenAt) })}
            action={
              <Link to="/markets" className="text-xs text-accent font-medium inline-flex items-center gap-1">
                {t('common.viewAll')} <ArrowRight size={12} />
              </Link>
            }
          />
          <ul className="divide-y divide-line/60">
            {SUMMARY.map((id) => {
              const p = snapshot.prices[id];
              const hist = priceHistory(id, '24h', scenario, tick, new Date(snapshot.takenAt)).map((h) => h.price);
              const up = p.changePct24h >= 0;
              return (
                <li key={id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{t(`mat.${id}` as TranslationKey)}</div>
                    <div className="text-[11px] text-muted">{p.unit}</div>
                  </div>
                  <Sparkline data={hist} width={72} />
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular">{fmt.eur2(p.price)}</div>
                    <div className={clsx('text-[11px] tabular inline-flex items-center gap-0.5', up ? 'text-accent' : 'text-neg')}>
                      {up ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                      {fmt.signedPct(p.changePct24h / 100)}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* Recent valuations */}
        <Card className="card-pad lg:col-span-2">
          <SectionTitle
            title={t('home.recent')}
            action={
              <Link to="/valuations" className="text-xs text-accent font-medium inline-flex items-center gap-1">
                {t('common.viewAll')} <ArrowRight size={12} />
              </Link>
            }
          />
          {valuations.length === 0 ? (
            <EmptyState icon={<ClipboardList size={20} />} text={t('home.empty.valuations')} />
          ) : (
            <ul className="divide-y divide-line/60">
              {valuations.slice(0, 5).map((v) => {
                const r = summarize(v, live);
                const veh = getDemoVehicle(v.vehicleProfileKey);
                if (!r || !veh) return null;
                return (
                  <li key={v.id}>
                    <Link to={`/valuations/${v.id}/decision`} className="flex items-center gap-3 py-2.5 hover:bg-elevated/40 -mx-2 px-2 rounded-xl transition">
                      <div className="w-20 shrink-0">
                        <VehicleIllustration body={veh.spec.bodyStyle} diagram={veh.diagram} color={veh.color} damage={veh.damage} showGround={false} className="w-full text-fg" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate">
                          {v.identity.make} {v.identity.model} {v.identity.modelYear}
                        </div>
                        <div className="text-[11px] text-muted truncate">
                          {t(`vstatus.${v.status}` as TranslationKey)} · {fmt.dateTime(v.updatedAt)} · {t(`strategy.${r.comparison.bestId}` as TranslationKey)}
                        </div>
                      </div>
                      <div className="text-right hidden sm:block">
                        <div className="text-sm font-semibold tabular">{fmt.eur(r.recommendation.policyCeiling)}</div>
                        <div className="text-[11px] text-muted">{t('vals.ceiling')}</div>
                      </div>
                      <DecisionBadge status={r.recommendation.status} className="hidden md:inline-flex" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="card-pad">
          <SectionTitle title={t('home.pending')} sub={t('home.offersCount', { n: pending.length })} />
          {pending.length === 0 ? (
            <EmptyState icon={<Handshake size={20} />} text={t('home.empty.offers')} />
          ) : (
            <ul className="space-y-2">
              {pending.map((x) => (
                <li key={x.id}>
                  <Link to={`/transactions/${x.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-line/70 px-3 py-2.5 hover:bg-elevated/40">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{x.vehicleLabel}</div>
                      <div className="text-[11px] text-muted">
                        {x.offer.offerNumber} · {t('tx.validUntil')} {fmt.date(x.offer.validUntil)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-semibold tabular">{fmt.eur(x.offer.offerPriceEUR)}</div>
                      <TxBadge status={x.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="card-pad">
          <SectionTitle title={t('home.activity')} />
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activity} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={chartColors.line} strokeOpacity={0.5} />
                <XAxis dataKey="week" {...axisProps} />
                <YAxis allowDecimals={false} {...axisProps} />
                <Tooltip {...tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey={t('home.kpi.openOffers')} fill={chartColors.accent2} radius={[4, 4, 0, 0]} />
                <Bar dataKey={t('home.kpi.accepted')} fill={chartColors.accent} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="card-pad">
          <SectionTitle title={t('home.expectedContribution')} sub={t('home.acceptedCount', { n: inRecovery.length })} />
          <Metric label={t('dec.expectedContribution')} value={expectedFromAccepted} format={fmt.eur} size="lg" tone="auto" />
          <ul className="mt-3 space-y-1.5">
            {inRecovery.map((x) => (
              <li key={x.id} className="flex justify-between text-sm">
                <Link to={`/transactions/${x.id}`} className="truncate hover:text-accent">
                  {x.vehicleLabel}
                </Link>
                <span className="tabular text-muted">{fmt.eur(x.baseline?.expectedContribution ?? 0)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="card-pad lg:col-span-2">
          <SectionTitle title={t('home.estVsActual')} />
          {variance.length === 0 ? (
            <EmptyState text={t('home.empty.completed')} />
          ) : (
            <div className="grid sm:grid-cols-[1fr_220px] gap-4 items-center">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={varianceChart} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={chartColors.line} strokeOpacity={0.5} />
                    <XAxis dataKey="name" {...axisProps} />
                    <YAxis {...axisProps} tickFormatter={(v) => fmt.eur(v)} width={70} />
                    <Tooltip {...tooltipStyle} formatter={(v: number) => fmt.eur(v)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey={t('common.estimated')} fill={chartColors.muted} radius={[4, 4, 0, 0]} />
                    <Bar dataKey={t('common.actual')} fill={chartColors.accent} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2">
                {variance.map(({ x, v }) => (
                  <li key={x.id}>
                    <Link to={`/transactions/${x.id}`} className="block rounded-xl border border-line/70 px-3 py-2 hover:bg-elevated/40">
                      <div className="text-sm font-medium truncate">{x.vehicleLabel}</div>
                      <div className={clsx('text-sm tabular font-semibold inline-flex items-center gap-1', v.contributionVariance < 0 ? 'text-neg' : 'text-accent')}>
                        {v.contributionVariance < 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />}
                        {fmt.signedEur(v.contributionVariance)}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        {demoMode && (
          <Card className="card-pad">
            <SectionTitle
              title={t('home.demoTitle')}
              sub={t('home.demoText')}
              icon={<Presentation size={16} className="text-accent2" />}
              action={
                <Link to="/settings/demo" className="text-xs text-accent font-medium">
                  {t('demo.guide')}
                </Link>
              }
            />
            <div className="grid grid-cols-2 gap-2">
              {DEMO_VEHICLES.map((v) => (
                <button
                  key={v.id}
                  onClick={() => loadScenario(v.profileKey)}
                  className="text-left rounded-xl border border-line/70 p-2 hover:bg-elevated/50 hover:border-accent/40 transition group"
                >
                  <VehicleIllustration body={v.spec.bodyStyle} diagram={v.diagram} color={v.color} damage={v.damage} showGround={false} className="w-full text-fg" />
                  <div className="text-xs font-medium truncate mt-1">
                    {v.spec.make} {v.spec.model}
                  </div>
                  <div className="text-[10px] text-muted truncate flex items-center gap-1">
                    <PlayCircle size={10} className="text-accent" /> {t(v.demo.intendedOutcomeKey as TranslationKey)}
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
