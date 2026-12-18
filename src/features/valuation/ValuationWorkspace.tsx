import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Lock, Radio, Save, RefreshCw, FileSignature, Sparkles, Unlock, ArrowLeft } from 'lucide-react';
import { AnimatedValue, Badge, Button, Card, EmptyState, Segmented } from '../../components/ui';
import { DecisionBadge } from '../../components/valuation/badges';
import { VehicleIllustration } from '../../components/vehicle/VehicleIllustration';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useValuationData } from './useValuationData';
import { useValuations } from '../../store/valuations';
import { useLiveSnapshot } from '../../store/market';
import { useUI } from '../../store/ui';
import { InspectionTab } from '../inspection/InspectionTab';
import { DecisionTab } from './DecisionTab';
import { WhatIfTab } from './WhatIfTab';
import { CreateOfferDialog } from '../transactions/CreateOfferDialog';
import { COMMODITY_IDS } from '../../data/market-data';

type Tab = 'inspection' | 'decision' | 'whatif';

export function ValuationWorkspace() {
  const { id, tab: tabParam } = useParams();
  const navigate = useNavigate();
  const { t, fmt } = useI18n();
  const data = useValuationData(id);
  const save = useValuations((s) => s.save);
  const reopen = useValuations((s) => s.reopen);
  const refreshMarket = useValuations((s) => s.refreshMarket);
  const live = useLiveSnapshot();
  const toast = useUI((s) => s.toast);
  const confirm = useUI((s) => s.requestConfirm);
  const setCtx = useUI((s) => s.setCopilotContext);
  const setCopilotOpen = useUI((s) => s.setCopilotOpen);
  const [offerOpen, setOfferOpen] = useState(false);
  const tab: Tab = tabParam === 'inspection' || tabParam === 'whatif' ? tabParam : 'decision';

  useEffect(() => {
    if (id) setCtx(id);
  }, [id, setCtx]);

  if (!data) {
    return (
      <Card>
        <EmptyState
          text={t('ws.notFound')}
          action={
            <Link to="/valuations" className="text-accent text-sm font-medium">
              {t('nav.valuations')}
            </Link>
          }
        />
      </Card>
    );
  }
  const { valuation, vehicle, result, readOnly } = data;
  const editable = valuation.status === 'draft' && !readOnly;
  const rec = result.recommendation;
  const best = result.comparison.strategies[result.comparison.bestId];
  const marketMoved = COMMODITY_IDS.some((c) => Math.abs(live.prices[c].price / valuation.market.prices[c].price - 1) > 0.0005) || live.scenario !== valuation.market.scenario;
  const conditions = Object.fromEntries(vehicle.components.map((c) => [c.type, valuation.componentStates[c.id]?.condition ?? c.condition]));

  const doRefresh = () =>
    confirm({
      title: t('ws.refresh'),
      text: t('ws.refreshConfirm'),
      onConfirm: () => {
        refreshMarket(valuation.id, live);
        toast(t('toast.marketRefreshed'));
      },
    });

  return (
    <div className="space-y-4">
      <button onClick={() => navigate('/valuations')} className="text-xs text-muted hover:text-fg inline-flex items-center gap-1">
        <ArrowLeft size={13} /> {t('nav.valuations')}
      </button>
      <Card className="overflow-hidden">
        <div className="grid md:grid-cols-[220px_1fr_auto] gap-4 p-4 items-center">
          <VehicleIllustration
            body={vehicle.spec.bodyStyle}
            diagram={vehicle.diagram}
            color={vehicle.color}
            damage={vehicle.damage}
            conditions={conditions}
            className="w-full max-w-[260px] text-fg"
            title={`${valuation.identity.make} ${valuation.identity.model}`}
          />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">
                {valuation.identity.make} {valuation.identity.model} {valuation.identity.modelYear}
              </h1>
              <Badge tone="neutral">{t(`vstatus.${valuation.status}` as TranslationKey)}</Badge>
            </div>
            <div className="text-xs text-muted">
              <span className="font-mono">{valuation.identity.vin}</span> · {valuation.identity.engine} · {t(`fuel.${valuation.identity.fuelType}` as TranslationKey)} · {fmt.num(valuation.identity.curbWeightKg)} kg ·{' '}
              {t(`country.${valuation.country}` as TranslationKey)}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {valuation.frozenAssumptions ? (
                <Badge tone="info" icon={<Lock size={11} />}>{readOnly ? t('ws.readOnly') : t('ws.saved')}</Badge>
              ) : (
                <Badge tone="accent" icon={<Radio size={11} />}>{t('ws.draft')}</Badge>
              )}
              <span className="text-muted">{t('ws.snapshot', { time: fmt.dateTime(valuation.market.takenAt) })} · {t(`scen.${valuation.market.scenario}` as TranslationKey)}</span>
              {marketMoved && !readOnly && valuation.status === 'draft' && (
                <button onClick={doRefresh} className="text-accent2 font-medium inline-flex items-center gap-1 hover:underline">
                  <RefreshCw size={11} /> {t('ws.refresh')}
                </button>
              )}
            </div>
          </div>
          <div className="flex md:flex-col items-end gap-2 md:text-right justify-between">
            <div>
              <div className="label">{t('dec.policy')}</div>
              <div className="text-2xl font-semibold tabular">
                <AnimatedValue value={rec.policyCeiling} format={fmt.eur} />
              </div>
              <div className="text-[11px] text-muted">
                {t(`strategy.${result.comparison.bestId}` as TranslationKey)} · {t('dec.riskAdjusted')} {fmt.eur(best.financials.riskAdjustedContribution)}
              </div>
            </div>
            <DecisionBadge status={rec.status} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-line bg-elevated/30">
          <Segmented<Tab>
            value={tab}
            onChange={(v) => navigate(`/valuations/${valuation.id}/${v}`)}
            options={[
              { value: 'inspection', label: t('tab.inspection') },
              { value: 'decision', label: t('tab.decision') },
              { value: 'whatif', label: t('tab.whatif') },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" icon={<Sparkles size={14} />} onClick={() => setCopilotOpen(true)}>
              Copilot
            </Button>
            {editable && (
              <Button size="sm" icon={<Save size={14} />} onClick={() => { save(valuation.id, data.live); toast(t('toast.saved')); }}>
                {t('ws.save')}
              </Button>
            )}
            {!editable && !readOnly && (
              <Button size="sm" variant="outline" icon={<Unlock size={14} />} onClick={() => confirm({ title: t('ws.unlock'), text: t('ws.unlockConfirm'), onConfirm: () => reopen(valuation.id) })}>
                {t('ws.unlock')}
              </Button>
            )}
            {!readOnly && (
              <Button size="sm" variant="primary" icon={<FileSignature size={14} />} onClick={() => setOfferOpen(true)}>
                {t('ws.createOffer')}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {tab === 'inspection' && <InspectionTab data={data} editable={editable} />}
      {tab === 'decision' && <DecisionTab data={data} editable={editable} />}
      {tab === 'whatif' && <WhatIfTab data={data} editable={editable} />}

      <CreateOfferDialog open={offerOpen} onClose={() => setOfferOpen(false)} data={data} />
    </div>
  );
}
