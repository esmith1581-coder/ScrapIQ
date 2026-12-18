import { useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Handshake, Lightbulb, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, EmptyState, Metric, PageHeader, Segmented, SectionTitle } from '../../components/ui';
import { TxBadge } from '../../components/valuation/badges';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useTransactions } from '../../store/transactions';
import { useSettings } from '../../store/settings';
import { computeVariance, suggestRuleAdjustments } from '../../services/transactions';
import type { PurchaseTransaction } from '../../types/domain';

type Tab = 'open' | 'active' | 'completed' | 'all';

export function TransactionsPage() {
  const { t, fmt } = useI18n();
  const txs = useTransactions((s) => s.transactions);
  const suppliers = useSettings((s) => s.suppliers);
  const [tab, setTab] = useState<Tab>('open');
  const isCompleted = (x: PurchaseTransaction) => x.status === 'accepted' && x.recovery?.stage === 'completed';
  const list = txs.filter((x) =>
    tab === 'all'
      ? true
      : tab === 'open'
        ? ['draft', 'offered', 'negotiating'].includes(x.status)
        : tab === 'active'
          ? x.status === 'accepted' && !isCompleted(x)
          : isCompleted(x),
  );
  const analytics = suggestRuleAdjustments(txs);

  return (
    <div>
      <PageHeader title={t('tx.title')} sub={t('tx.subtitle')} />
      <div className="grid xl:grid-cols-[1fr_360px] gap-5 items-start">
        <div>
          <Segmented<Tab>
            value={tab}
            onChange={setTab}
            className="mb-4"
            options={[
              { value: 'open', label: t('tx.tab.open') },
              { value: 'active', label: t('tx.tab.active') },
              { value: 'completed', label: t('tx.tab.completed') },
              { value: 'all', label: t('tx.tab.all') },
            ]}
          />
          {list.length === 0 ? (
            <Card>
              <EmptyState icon={<Handshake size={20} />} text={t('tx.empty')} />
            </Card>
          ) : (
            <div className="space-y-2">
              {list.map((x) => {
                const sup = suppliers.find((s) => s.id === x.supplierId);
                const v = x.baseline && x.recovery?.stage === 'completed' ? computeVariance(x.baseline, x.recovery) : null;
                return (
                  <Link key={x.id} to={`/transactions/${x.id}`} className="card p-4 flex flex-wrap sm:flex-nowrap items-center gap-3 hover:border-accent/40 transition">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{x.vehicleLabel}</div>
                      <div className="text-[11px] text-muted truncate">
                        {x.offer.offerNumber} · {sup?.name ?? x.supplierId} · {fmt.date(x.updatedAt)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold tabular">{fmt.eur(x.agreedPriceEUR ?? x.offer.offerPriceEUR)}</div>
                      <div className="text-[11px] text-muted">{x.agreedPriceEUR !== null ? t('tx.agreedPrice') : t('tx.offerPrice')}</div>
                    </div>
                    {x.recovery && x.status === 'accepted' && (
                      <span className="text-[11px] text-muted w-28 text-right">{t(`stage.${x.recovery.stage}` as TranslationKey)}</span>
                    )}
                    {v && (
                      <span className={clsx('text-sm font-semibold tabular inline-flex items-center gap-1 w-24 justify-end', v.contributionVariance < 0 ? 'text-neg' : 'text-accent')}>
                        {v.contributionVariance < 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />}
                        {fmt.signedEur(v.contributionVariance)}
                      </span>
                    )}
                    <TxBadge status={x.status} />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <Card className="card-pad space-y-4">
          <SectionTitle title={t('analytics.title')} sub={t('analytics.subtitle')} icon={<Lightbulb size={16} className="text-warn" />} />
          <div className="grid grid-cols-3 gap-3">
            <Metric size="sm" label={t('analytics.completed')} value={analytics.completed} format={fmt.num} />
            <Metric size="sm" label={t('analytics.avgRevErr')} value={(analytics.avgRevenueErrorPct ?? 0) / 100} format={(n) => (analytics.avgRevenueErrorPct === null ? '—' : fmt.signedPct(n))} />
            <Metric size="sm" label={t('analytics.avgContrib')} value={analytics.avgContributionVariance ?? 0} format={(n) => (analytics.avgContributionVariance === null ? '—' : fmt.signedEur(n))} />
          </div>
          {analytics.byType.length > 0 && (
            <ul className="space-y-1 text-xs">
              {analytics.byType
                .sort((a, b) => a.avgErrorPct - b.avgErrorPct)
                .map((b) => (
                  <li key={b.type} className="flex justify-between">
                    <span>{t(`comp.${b.type}` as TranslationKey)}</span>
                    <span className={clsx('tabular', b.avgErrorPct < 0 ? 'text-neg' : 'text-accent')}>{fmt.signedPct(b.avgErrorPct / 100)}</span>
                  </li>
                ))}
            </ul>
          )}
          <ul className="space-y-2">
            {analytics.suggestions.map((s, i) => (
              <li key={i} className="text-xs rounded-lg bg-elevated/60 px-3 py-2">
                {t(s.key as TranslationKey, { ...s.params, component: s.params.component ? t(`comp.${s.params.component}` as TranslationKey) : '' })}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
