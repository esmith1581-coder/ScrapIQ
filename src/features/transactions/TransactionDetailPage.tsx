import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowLeft, Printer, Send, MessageSquare, CheckCircle2, XCircle, Clock, Ban, Lock, ExternalLink, PlayCircle, Flag } from 'lucide-react';
import type { ActualRecoveryResult, PurchaseTransaction, RecoveryStage, TransactionStatus, VarianceReason } from '../../types/domain';
import { Badge, Button, Card, Dialog, EmptyState, Field, Metric, NumberInput, SectionTitle, Select } from '../../components/ui';
import { TxBadge } from '../../components/valuation/badges';
import { axisProps, chartColors, tooltipStyle } from '../../components/charts/theme';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useTransactions } from '../../store/transactions';
import { useValuations } from '../../store/valuations';
import { useSettings } from '../../store/settings';
import { useUI } from '../../store/ui';
import { buildSupplierOffer, captureBaseline, computeVariance } from '../../services/transactions';
import { runValuation } from '../../services/valuation-engine';
import { inputForValuation } from '../../services/valuation-engine/build-input';
import { getDemoVehicle } from '../../data/demo-vehicles';
import { useValuationData } from '../valuation/useValuationData';
import { SupplierOfferView } from './SupplierOfferDocument';

const REASONS: VarianceReason[] = ['parts_price', 'sell_through', 'labour_overrun', 'hidden_damage', 'commodity_move', 'converter_assay', 'storage_time', 'transport'];
const STAGES: RecoveryStage[] = ['not_started', 'processing', 'components_recovered', 'parts_selling', 'completed'];

export function TransactionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, fmt } = useI18n();
  const tx = useTransactions((s) => s.transactions.find((x) => x.id === id));
  const setStatus = useTransactions((s) => s.setStatus);
  const updatePrice = useTransactions((s) => s.updateOfferPrice);
  const accept = useTransactions((s) => s.accept);
  const setValStatus = useValuations((s) => s.setStatus);
  const suppliers = useSettings((s) => s.suppliers);
  const company = useSettings((s) => s.company);
  const live = { rules: useSettings((s) => s.rules), countries: useSettings((s) => s.countries), suppliers };
  const toast = useUI((s) => s.toast);
  const confirm = useUI((s) => s.requestConfirm);
  const data = useValuationData(tx?.valuationId);
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [priceOpen, setPriceOpen] = useState(false);
  const [agreed, setAgreed] = useState(0);

  useEffect(() => {
    const after = () => document.body.classList.remove('printing-offer');
    window.addEventListener('afterprint', after);
    return () => window.removeEventListener('afterprint', after);
  }, []);

  if (!tx) {
    return (
      <Card>
        <EmptyState text={t('tx.notFound')} action={<Link to="/transactions" className="text-accent text-sm">{t('nav.transactions')}</Link>} />
      </Card>
    );
  }
  const supplier = suppliers.find((s) => s.id === tx.supplierId) ?? { id: tx.supplierId, name: tx.supplierId, country: 'LV' as const, contactName: '', email: '', phone: '', terms: '', priceAdjustmentPct: 0, fixedDiscountEUR: 0, transport: 'we_collect' as const, notes: '', internalScore: 0 };
  const doc = data ? buildSupplierOffer(tx, data.valuation, supplier, company) : null;

  const change = (status: TransactionStatus) => {
    setStatus(tx.id, status);
    if (['rejected', 'expired', 'cancelled'].includes(status) && data) setValStatus(data.valuation.id, 'saved');
    toast(t('toast.statusUpdated'));
  };

  const doAccept = () => {
    if (!data) return;
    const vehicle = getDemoVehicle(data.valuation.vehicleProfileKey)!;
    // Baseline uses the saved valuation's frozen snapshot and assumptions at the agreed price.
    const result = runValuation(inputForValuation(data.valuation, vehicle, live, { purchasePriceEUR: agreed }));
    const baseline = captureBaseline(result, result.comparison.bestId, agreed, data.valuation.market.id, new Date());
    accept(tx.id, agreed, baseline);
    setValStatus(data.valuation.id, 'accepted');
    setAcceptOpen(false);
    toast(t('toast.accepted'));
  };

  const print = () => {
    let embedded = false;
    try { embedded = window.self !== window.top; } catch { embedded = true; }
    if (embedded) toast(t('tx.printEmbedded'));
    document.body.classList.add('printing-offer');
    setTimeout(() => {
      try { window.print(); } catch { /* print blocked by host frame */ }
      setTimeout(() => document.body.classList.remove('printing-offer'), 500);
    }, 50);
  };

  const open = ['draft', 'offered', 'negotiating'].includes(tx.status);
  const completed = tx.recovery?.stage === 'completed';

  return (
    <div className="space-y-4">
      <button onClick={() => navigate('/transactions')} className="text-xs text-muted hover:text-fg inline-flex items-center gap-1 no-print">
        <ArrowLeft size={13} /> {t('nav.transactions')}
      </button>
      <Card className="card-pad no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{tx.vehicleLabel}</h1>
              <TxBadge status={tx.status} />
            </div>
            <div className="text-xs text-muted mt-1">
              {tx.offer.offerNumber} · {supplier.name} · {t('tx.offerPrice')} <b className="text-fg tabular">{fmt.eur(tx.offer.offerPriceEUR)}</b>
              {tx.agreedPriceEUR !== null && (
                <>
                  {' '}· {t('tx.agreedPrice')} <b className="text-fg tabular">{fmt.eur(tx.agreedPriceEUR)}</b>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {tx.status === 'draft' && <Button size="sm" variant="primary" icon={<Send size={14} />} onClick={() => change('offered')}>{t('tx.markOffered')}</Button>}
            {tx.status === 'offered' && <Button size="sm" icon={<MessageSquare size={14} />} onClick={() => change('negotiating')}>{t('tx.negotiate')}</Button>}
            {tx.status === 'negotiating' && <Button size="sm" onClick={() => { setAgreed(tx.offer.offerPriceEUR); setPriceOpen(true); }}>{t('tx.updateOffer')}</Button>}
            {(tx.status === 'offered' || tx.status === 'negotiating') && (
              <>
                <Button size="sm" variant="primary" icon={<CheckCircle2 size={14} />} onClick={() => { setAgreed(tx.offer.offerPriceEUR); setAcceptOpen(true); }} disabled={!data}>{t('tx.accept')}</Button>
                <Button size="sm" variant="outline" icon={<XCircle size={14} />} onClick={() => change('rejected')}>{t('tx.reject')}</Button>
                <Button size="sm" variant="ghost" icon={<Clock size={14} />} onClick={() => change('expired')}>{t('tx.expire')}</Button>
              </>
            )}
            {open && (
              <Button size="sm" variant="ghost" icon={<Ban size={14} />} onClick={() => confirm({ title: t('tx.cancel'), text: t('tx.cancelConfirm'), danger: true, onConfirm: () => change('cancelled') })}>
                {t('tx.cancel')}
              </Button>
            )}
            {data && (
              <Link to={`/valuations/${data.valuation.id}/decision`} className="inline-flex items-center gap-1 h-8 px-3 text-xs rounded-xl bg-elevated hover:bg-line/70 font-medium">
                <ExternalLink size={13} /> {t('tx.openValuation')}
              </Link>
            )}
          </div>
        </div>
      </Card>

      <div className="grid xl:grid-cols-[1.25fr_1fr] gap-4 items-start">
        <div className="space-y-2">
          <div className="flex items-center justify-between no-print">
            <h2 className="font-semibold">{t('tx.previewOffer')}</h2>
            <Button size="sm" icon={<Printer size={14} />} onClick={print} disabled={!doc}>{t('tx.print')}</Button>
          </div>
          {doc ? <SupplierOfferView doc={doc} /> : <Card><EmptyState text={t('ws.notFound')} /></Card>}
        </div>

        <div className="space-y-4 no-print">
          <Card className="card-pad">
            <SectionTitle title={tx.baseline ? t('tx.baseline') : t('dec.title')} icon={<Lock size={14} className="text-muted" />} sub={t('tx.internal')} />
            {tx.baseline ? (
              <div className="grid grid-cols-2 gap-3">
                <Metric size="sm" label={t('dec.expectedRevenue')} value={tx.baseline.expectedRevenue} format={fmt.eur} />
                <Metric size="sm" label={t('dec.operatingCosts')} value={tx.baseline.operatingCosts} format={fmt.eur} />
                <Metric size="sm" label={t('tx.agreedPrice')} value={tx.baseline.purchasePrice} format={fmt.eur} />
                <Metric size="sm" label={t('dec.expectedContribution')} value={tx.baseline.expectedContribution} format={fmt.eur} tone="auto" />
                <Metric size="sm" label={t('dec.margin')} value={tx.baseline.contributionMargin ?? 0} format={fmt.pct} />
                <Metric size="sm" label={t('dec.reserve')} value={tx.baseline.uncertaintyReserve} format={fmt.eur} />
                <div className="col-span-2 text-[11px] text-muted">
                  {t(`strategy.${tx.baseline.strategyId}` as TranslationKey)} · {fmt.dateTime(tx.baseline.capturedAt)}
                </div>
              </div>
            ) : data ? (
              <div className="grid grid-cols-2 gap-3">
                <Metric size="sm" label={t('dec.policy')} value={data.result.recommendation.policyCeiling} format={fmt.eur} />
                <Metric size="sm" label={t('dec.riskAdjusted')} value={data.result.comparison.strategies[data.result.comparison.bestId].financials.riskAdjustedContribution} format={fmt.eur} tone="auto" />
                <p className="col-span-2 text-[11px] text-muted">{t('tx.noBaseline')}</p>
              </div>
            ) : null}
          </Card>

          <Card className="card-pad">
            <SectionTitle title={t('tx.timeline')} />
            <ol className="relative border-l border-line ml-2 space-y-3">
              {tx.events.map((e, i) => (
                <li key={i} className="ml-4">
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-accent2" />
                  <div className="text-sm">{t(`tx.event.${e.type}` as TranslationKey)}{e.type === 'price' && e.note ? `: ${fmt.eur(Number(e.note))}` : ''}</div>
                  <div className="text-[11px] text-muted">{fmt.dateTime(e.at)}</div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {tx.status === 'accepted' && tx.baseline && tx.recovery && (
        <div className="space-y-4 no-print">
          <RecoveryEditor tx={tx} />
          {completed ? <Reconciliation tx={tx} /> : <Card className="card-pad text-sm text-muted">{t('recon.notComplete')}</Card>}
        </div>
      )}

      <Dialog
        open={acceptOpen}
        onClose={() => setAcceptOpen(false)}
        title={t('tx.acceptTitle')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAcceptOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={doAccept} disabled={!(agreed > 0)}>{t('tx.accept')}</Button>
          </>
        }
      >
        <p className="text-sm text-muted mb-3">{t('tx.acceptText')}</p>
        <Field label={t('tx.agreedPrice')} htmlFor="agreed">
          <NumberInput id="agreed" value={agreed} min={1} max={100000} suffix="€" onCommit={setAgreed} />
        </Field>
      </Dialog>
      <Dialog
        open={priceOpen}
        onClose={() => setPriceOpen(false)}
        title={t('tx.updateOffer')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPriceOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={() => { updatePrice(tx.id, agreed); setPriceOpen(false); toast(t('toast.statusUpdated')); }} disabled={!(agreed > 0)}>{t('common.save')}</Button>
          </>
        }
      >
        <Field label={t('tx.offerPrice')} htmlFor="newprice">
          <NumberInput id="newprice" value={agreed} min={1} max={100000} suffix="€" onCommit={setAgreed} />
        </Field>
      </Dialog>
    </div>
  );
}

function RecoveryEditor({ tx }: { tx: PurchaseTransaction }) {
  const { t, fmt } = useI18n();
  const updateRecovery = useTransactions((s) => s.updateRecovery);
  const toast = useUI((s) => s.toast);
  const confirm = useUI((s) => s.requestConfirm);
  const base = tx.baseline!;
  const initial = useMemo<ActualRecoveryResult>(() => {
    const r = tx.recovery!;
    const comps = base.componentEstimates.map(
      (c) => r.components.find((x) => x.componentId === c.componentId) ?? { componentId: c.componentId, type: c.type, recovered: false, sold: false, actualRevenueEUR: 0 },
    );
    return { ...r, components: comps };
  }, [tx.recovery, base]);
  const [r, setR] = useState<ActualRecoveryResult>(initial);
  useEffect(() => setR(initial), [initial]);
  const locked = tx.recovery?.stage === 'completed';
  const setComp = (id: string, p: Partial<ActualRecoveryResult['components'][number]>) =>
    setR((x) => ({ ...x, components: x.components.map((c) => (c.componentId === id ? { ...c, ...p } : c)) }));

  const saveIt = (stage?: RecoveryStage) => {
    const next: ActualRecoveryResult = {
      ...r,
      stage: stage ?? r.stage,
      startedAt: r.startedAt ?? (stage && stage !== 'not_started' ? new Date().toISOString() : r.stage !== 'not_started' ? new Date().toISOString() : null),
      completedAt: stage === 'completed' ? new Date().toISOString() : r.completedAt,
    };
    updateRecovery(tx.id, next, stage === 'completed' ? 'completed' : 'recovery');
    toast(t('toast.recoverySaved'));
  };

  return (
    <Card className="card-pad">
      <SectionTitle
        title={t('tx.recovery')}
        sub={t(`stage.${r.stage}` as TranslationKey)}
        action={
          !locked && r.stage === 'not_started' ? (
            <Button size="sm" variant="primary" icon={<PlayCircle size={14} />} onClick={() => { setR((x) => ({ ...x, stage: 'processing' })); saveIt('processing'); }}>
              {t('rf.start')}
            </Button>
          ) : undefined
        }
      />
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5">
        <div>
          <div className="label mb-2">{t('rf.components')}</div>
          <div className="overflow-x-auto scrollbar-thin -mx-1">
            <table className="w-full text-xs tabular min-w-[460px]">
              <thead className="text-muted text-left">
                <tr>
                  <th className="font-medium px-1 py-1">{t('dec.component')}</th>
                  <th className="font-medium px-1 py-1 text-right">{t('common.estimated')}</th>
                  <th className="font-medium px-1 py-1 text-center">{t('rf.recovered')}</th>
                  <th className="font-medium px-1 py-1 text-center">{t('rf.sold')}</th>
                  <th className="font-medium px-1 py-1 text-right">{t('rf.actualRevenue')}</th>
                </tr>
              </thead>
              <tbody>
                {base.componentEstimates.map((c) => {
                  const a = r.components.find((x) => x.componentId === c.componentId)!;
                  return (
                    <tr key={c.componentId} className="border-t border-line/50">
                      <td className="px-1 py-1.5">
                        {t(`comp.${c.type}` as TranslationKey)}
                        <span className="block text-[10px] text-muted">{c.route === 'part' ? t('insp.routePart') : t('insp.routeScrap')}</span>
                      </td>
                      <td className="px-1 py-1.5 text-right text-muted">{fmt.eur(c.estimatedRevenue)}</td>
                      <td className="px-1 py-1.5 text-center">
                        <input type="checkbox" aria-label={`${t('rf.recovered')}: ${t(`comp.${c.type}` as TranslationKey)}`} disabled={locked} checked={a.recovered} onChange={(e) => setComp(c.componentId, { recovered: e.target.checked })} />
                      </td>
                      <td className="px-1 py-1.5 text-center">
                        <input type="checkbox" aria-label={`${t('rf.sold')}: ${t(`comp.${c.type}` as TranslationKey)}`} disabled={locked} checked={a.sold} onChange={(e) => setComp(c.componentId, { sold: e.target.checked })} />
                      </td>
                      <td className="px-1 py-1.5 w-28">
                        <NumberInput value={a.actualRevenueEUR} min={0} max={100000} disabled={locked} ariaLabel={`${t('rf.actualRevenue')}: ${t(`comp.${c.type}` as TranslationKey)}`} onCommit={(n) => setComp(c.componentId, { actualRevenueEUR: n })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="space-y-3">
          <Field label={t('rf.stage')} htmlFor="rf-stage">
            <Select<RecoveryStage> id="rf-stage" disabled={locked} value={r.stage} onChange={(stage) => setR((x) => ({ ...x, stage }))} options={STAGES.filter((s) => s !== 'completed').map((s) => ({ value: s, label: t(`stage.${s}` as TranslationKey) }))} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            {([
              ['materialsRevenueEUR', 'rf.materials'],
              ['labourCostEUR', 'rf.labour'],
              ['processingCostEUR', 'rf.processing'],
              ['transportCostEUR', 'rf.transport'],
              ['storageCostEUR', 'rf.storage'],
              ['otherCostEUR', 'rf.other'],
            ] as const).map(([k, label]) => (
              <Field key={k} label={t(label)} htmlFor={`rf-${k}`}>
                <NumberInput id={`rf-${k}`} value={r[k]} min={0} max={100000} disabled={locked} suffix="€" onCommit={(n) => setR((x) => ({ ...x, [k]: n }))} />
              </Field>
            ))}
          </div>
          <fieldset>
            <legend className="text-xs font-medium text-muted mb-1.5">{t('rf.reasons')}</legend>
            <div className="flex flex-wrap gap-1.5">
              {REASONS.map((reason) => {
                const on = r.varianceReasons.includes(reason);
                return (
                  <button
                    key={reason}
                    type="button"
                    disabled={locked}
                    aria-pressed={on}
                    onClick={() => setR((x) => ({ ...x, varianceReasons: on ? x.varianceReasons.filter((y) => y !== reason) : [...x.varianceReasons, reason] }))}
                    className={clsx('chip border transition', on ? 'bg-accent2/15 text-accent2 border-accent2/40' : 'border-line text-muted hover:text-fg')}
                  >
                    {t(`vr.${reason}` as TranslationKey)}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <Field label={t('rf.lessons')} htmlFor="rf-lessons">
            <textarea id="rf-lessons" disabled={locked} className="input h-20 py-2" maxLength={1000} value={r.lessonsLearned} onChange={(e) => setR((x) => ({ ...x, lessonsLearned: e.target.value }))} />
          </Field>
          {!locked && (
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => saveIt()}>{t('rf.save')}</Button>
              <Button variant="outline" icon={<Flag size={14} />} onClick={() => confirm({ title: t('rf.complete'), text: t('rf.completeConfirm'), onConfirm: () => saveIt('completed') })}>
                {t('rf.complete')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function Reconciliation({ tx }: { tx: PurchaseTransaction }) {
  const { t, fmt } = useI18n();
  const v = computeVariance(tx.baseline!, tx.recovery!);
  const rows = [
    { k: 'recon.revenue', e: v.estimatedRevenue, a: v.actualRevenue, d: v.revenueVariance, good: v.revenueVariance >= 0 },
    { k: 'recon.costs', e: v.estimatedCosts, a: v.actualCosts, d: v.costVariance, good: v.costVariance <= 0 },
    { k: 'recon.contribution', e: v.expectedContribution, a: v.realizedContribution, d: v.contributionVariance, good: v.contributionVariance >= 0 },
  ] as const;
  const chart = v.componentErrors
    .filter((c) => c.estimated > 1 || c.actual > 1)
    .map((c) => ({ name: t(`comp.${c.type}` as TranslationKey), [t('common.estimated')]: Math.round(c.estimated), [t('common.actual')]: Math.round(c.actual) }));
  return (
    <Card className="card-pad">
      <SectionTitle title={t('tx.reconciliation')} sub={t('recon.title')} />
      <div className="grid md:grid-cols-4 gap-3">
        {rows.map((r) => (
          <div key={r.k} className="rounded-xl border border-line p-3">
            <div className="label">{t(r.k)}</div>
            <div className="flex items-baseline justify-between mt-1 text-sm tabular">
              <span className="text-muted">{t('common.estimated')}</span>
              <span>{fmt.eur(r.e)}</span>
            </div>
            <div className="flex items-baseline justify-between text-sm tabular">
              <span className="text-muted">{t('common.actual')}</span>
              <span className="font-semibold">{fmt.eur(r.a)}</span>
            </div>
            <div className={clsx('text-right text-sm font-semibold tabular mt-1 inline-flex w-full justify-end items-center gap-1', r.good ? 'text-accent' : 'text-neg')}>
              {r.good ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
              {fmt.signedEur(r.d)}
            </div>
          </div>
        ))}
        <div className="rounded-xl border border-line p-3">
          <div className="label">{t('recon.margin')}</div>
          <div className="flex items-baseline justify-between mt-1 text-sm tabular">
            <span className="text-muted">{t('common.estimated')}</span>
            <span>{fmt.pct(v.expectedMargin)}</span>
          </div>
          <div className="flex items-baseline justify-between text-sm tabular">
            <span className="text-muted">{t('common.actual')}</span>
            <span className="font-semibold">{fmt.pct(v.realizedMargin)}</span>
          </div>
          <div className={clsx('text-right text-sm font-semibold tabular mt-1', (v.marginVariancePts ?? 0) >= 0 ? 'text-accent' : 'text-neg')}>
            {v.marginVariancePts === null ? '—' : t('recon.pts', { n: `${v.marginVariancePts > 0 ? '+' : ''}${fmt.num1(v.marginVariancePts)}` })}
          </div>
        </div>
      </div>
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5 mt-5">
        <div>
          <h3 className="text-sm font-medium mb-2">{t('recon.componentErrors')}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke={chartColors.line} strokeOpacity={0.5} />
                <XAxis type="number" {...axisProps} tickFormatter={(x) => fmt.eur(x)} />
                <YAxis type="category" dataKey="name" {...axisProps} width={110} />
                <Tooltip {...tooltipStyle} formatter={(x: number) => fmt.eur(x)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey={t('common.estimated')} fill={chartColors.muted} fillOpacity={0.6} radius={[0, 4, 4, 0]} />
                <Bar dataKey={t('common.actual')} fill={chartColors.accent} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <div className="label mb-1.5">{t('recon.reasons')}</div>
            <div className="flex flex-wrap gap-1.5">
              {tx.recovery!.varianceReasons.length ? tx.recovery!.varianceReasons.map((r) => <Badge key={r} tone="info">{t(`vr.${r}` as TranslationKey)}</Badge>) : <span className="text-sm text-muted">{t('common.none')}</span>}
            </div>
          </div>
          <div>
            <div className="label mb-1.5">{t('recon.lessons')}</div>
            <p className="text-sm whitespace-pre-line">{tx.recovery!.lessonsLearned || '—'}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular">
              <tbody>
                {v.componentErrors.filter((c) => c.errorPct !== null && Math.abs(c.errorPct) >= 0.05).map((c) => (
                  <tr key={c.componentId} className="border-t border-line/50">
                    <td className="py-1.5">{t(`comp.${c.type}` as TranslationKey)}</td>
                    <td className={clsx('py-1.5 text-right font-medium', (c.errorPct ?? 0) < 0 ? 'text-neg' : 'text-accent')}>{fmt.signedPct(c.errorPct ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Card>
  );
}
