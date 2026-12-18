import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Trash2, Lock, Radio, ClipboardList } from 'lucide-react';
import { Badge, Button, Card, EmptyState, IconButton, PageHeader, Segmented } from '../../components/ui';
import { DecisionBadge } from '../../components/valuation/badges';
import { VehicleIllustration } from '../../components/vehicle/VehicleIllustration';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useValuations } from '../../store/valuations';
import { useLiveContext } from '../../store/settings';
import { useUI } from '../../store/ui';
import { getDemoVehicle } from '../../data/demo-vehicles';
import { summarize } from './useValuationData';
import type { ValuationStatus } from '../../types/domain';

type Filter = 'all' | ValuationStatus;

export function ValuationsPage() {
  const { t, fmt } = useI18n();
  const navigate = useNavigate();
  const valuations = useValuations((s) => s.valuations);
  const remove = useValuations((s) => s.remove);
  const live = useLiveContext();
  const confirm = useUI((s) => s.requestConfirm);
  const toast = useUI((s) => s.toast);
  const [filter, setFilter] = useState<Filter>('all');
  const list = valuations.filter((v) => filter === 'all' || v.status === filter);

  return (
    <div>
      <PageHeader
        title={t('vals.title')}
        sub={t('vals.subtitle')}
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => navigate('/valuations/new')}>
            {t('action.newValuation')}
          </Button>
        }
      />
      <Segmented
        value={filter}
        onChange={setFilter}
        className="mb-4"
        options={[
          { value: 'all', label: t('vals.filter.all') },
          { value: 'draft', label: t('vstatus.draft') },
          { value: 'saved', label: t('vstatus.saved') },
          { value: 'offered', label: t('vstatus.offered') },
          { value: 'accepted', label: t('vstatus.accepted') },
        ]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState icon={<ClipboardList size={20} />} text={t('vals.empty')} />
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 2xl:grid-cols-3 gap-3">
          {list.map((v) => {
            const r = summarize(v, live);
            const veh = getDemoVehicle(v.vehicleProfileKey);
            if (!r || !veh) return null;
            return (
              <Card key={v.id} as="article" className="p-4 flex gap-4 items-center hover:border-accent/40 transition">
                <Link to={`/valuations/${v.id}/decision`} className="flex gap-4 items-center flex-1 min-w-0">
                  <div className="w-24 sm:w-28 shrink-0">
                    <VehicleIllustration body={veh.spec.bodyStyle} diagram={veh.diagram} color={veh.color} damage={veh.damage} showGround={false} className="w-full text-fg" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-medium truncate">
                      {v.identity.make} {v.identity.model} {v.identity.modelYear}
                    </div>
                    <div className="text-[11px] text-muted truncate">
                      {v.identity.vin} · {t(`country.${v.country}` as TranslationKey)} · {fmt.date(v.updatedAt)}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="neutral">{t(`vstatus.${v.status}` as TranslationKey)}</Badge>
                      <DecisionBadge status={r.recommendation.status} />
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted pt-0.5">
                      <span>
                        {t('vals.asking')} <span className="text-fg tabular font-medium">{fmt.eur(v.askingPriceEUR)}</span>
                      </span>
                      <span>
                        {t('vals.ceiling')} <span className="text-fg tabular font-medium">{fmt.eur(r.recommendation.policyCeiling)}</span>
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1" title={v.frozenAssumptions ? t('vals.locked') : t('vals.live')}>
                        {v.frozenAssumptions ? <Lock size={11} /> : <Radio size={11} />}
                        {v.frozenAssumptions ? t('vals.locked') : t('vals.live')}
                      </span>
                    </div>
                  </div>
                </Link>
                <IconButton
                  label={t('common.delete')}
                  onClick={() =>
                    confirm({
                      title: t('vals.delete.title'),
                      text: t('vals.delete.text'),
                      danger: true,
                      confirmLabel: t('common.delete'),
                      onConfirm: () => {
                        remove(v.id);
                        toast(t('toast.deleted'), 'info');
                      },
                    })
                  }
                >
                  <Trash2 size={16} />
                </IconButton>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
