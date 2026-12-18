import { CheckCircle2, AlertTriangle, ArrowDownRight, HelpCircle, XCircle, CircleDashed, Circle } from 'lucide-react';
import type { ComponentCondition, DecisionStatus, TransactionStatus } from '../../types/domain';
import { Badge, type Tone } from '../ui';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';

export const DECISION_TONE: Record<DecisionStatus, Tone> = {
  recommended: 'accent',
  inspection: 'info',
  negotiate: 'warn',
  insufficient_info: 'neutral',
  not_recommended: 'neg',
};

export function DecisionIcon({ status, size = 16 }: { status: DecisionStatus; size?: number }) {
  switch (status) {
    case 'recommended':
      return <CheckCircle2 size={size} aria-hidden />;
    case 'inspection':
      return <AlertTriangle size={size} aria-hidden />;
    case 'negotiate':
      return <ArrowDownRight size={size} aria-hidden />;
    case 'insufficient_info':
      return <HelpCircle size={size} aria-hidden />;
    default:
      return <XCircle size={size} aria-hidden />;
  }
}

export function DecisionBadge({ status, className }: { status: DecisionStatus; className?: string }) {
  const { t } = useI18n();
  return (
    <Badge tone={DECISION_TONE[status]} icon={<DecisionIcon status={status} size={12} />} className={className}>
      {t(`decision.${status}` as TranslationKey)}
    </Badge>
  );
}

export const CONDITION_TONE: Record<ComponentCondition, Tone> = {
  unverified: 'warn',
  excellent: 'accent',
  good: 'accent',
  fair: 'info',
  damaged: 'neg',
  nonfunctional: 'neg',
  missing: 'neg',
};

export function ConditionBadge({ condition }: { condition: ComponentCondition }) {
  const { t } = useI18n();
  const icon = condition === 'unverified' ? <CircleDashed size={11} /> : condition === 'missing' ? <XCircle size={11} /> : <Circle size={9} fill="currentColor" />;
  return (
    <Badge tone={CONDITION_TONE[condition]} icon={icon}>
      {t(`cond.${condition}` as TranslationKey)}
    </Badge>
  );
}

export const TX_TONE: Record<TransactionStatus, Tone> = {
  draft: 'neutral',
  offered: 'info',
  negotiating: 'warn',
  accepted: 'accent',
  rejected: 'neg',
  expired: 'neutral',
  cancelled: 'neutral',
};

export function TxBadge({ status }: { status: TransactionStatus }) {
  const { t } = useI18n();
  return <Badge tone={TX_TONE[status]}>{t(`tx.status.${status}` as TranslationKey)}</Badge>;
}
