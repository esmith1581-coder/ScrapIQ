import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Lock, AlertTriangle } from 'lucide-react';
import { Button, Dialog, Field, Select } from '../../components/ui';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { useTransactions } from '../../store/transactions';
import { useValuations } from '../../store/valuations';
import { useSettings } from '../../store/settings';
import { useUI } from '../../store/ui';
import { createOffer, OFFER_CONDITION_KEYS } from '../../services/transactions';
import type { ValuationData } from '../valuation/useValuationData';
import { uid } from '../../utils/random';

export function CreateOfferDialog({ open, onClose, data }: { open: boolean; onClose: () => void; data: ValuationData }) {
  const { t, fmt } = useI18n();
  const navigate = useNavigate();
  const suppliers = useSettings((s) => s.suppliers);
  const rules = useSettings((s) => s.rules);
  const txCount = useTransactions((s) => s.transactions.length);
  const addTx = useTransactions((s) => s.add);
  const save = useValuations((s) => s.save);
  const setStatus = useValuations((s) => s.setStatus);
  const toast = useUI((s) => s.toast);
  const { valuation, result, live } = data;
  const ceiling = result.recommendation.policyCeiling;
  const suggested = Math.max(0, Math.floor(Math.min(valuation.askingPriceEUR, ceiling || valuation.askingPriceEUR) / 10) * 10);

  const [supplierId, setSupplierId] = useState(valuation.supplierId ?? suppliers[0]?.id ?? '');
  const [price, setPrice] = useState(String(suggested));
  const [validity, setValidity] = useState(String(rules.offerValidityDays));
  const [conds, setConds] = useState<string[]>([...OFFER_CONDITION_KEYS]);
  const [custom, setCustom] = useState('');
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (open) {
      setPrice(String(suggested));
      setSupplierId(valuation.supplierId ?? suppliers[0]?.id ?? '');
      setTried(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const p = parseFloat(price);
  const v = parseInt(validity, 10);
  const priceErr = !Number.isFinite(p) || p <= 0 ? t('offer.errorPrice') : null;
  const validityErr = !Number.isFinite(v) || v < 1 || v > 90 ? t('set.invalid', { min: 1, max: 90 }) : null;
  const supplierErr = !supplierId ? t('offer.errorSupplier') : null;

  const submit = () => {
    setTried(true);
    if (priceErr || validityErr || supplierErr) return;
    // A purchase offer always references a saved valuation with a locked market snapshot.
    if (valuation.status === 'draft') save(valuation.id, live);
    const offer = createOffer(p, v, new Date(), txCount + 101);
    offer.conditionKeys = conds;
    offer.customConditions = custom.trim();
    const id = uid('tx');
    addTx({
      id,
      valuationId: valuation.id,
      supplierId,
      status: 'draft',
      createdAt: offer.offerDate,
      updatedAt: offer.offerDate,
      offer,
      agreedPriceEUR: null,
      vehicleLabel: `${valuation.identity.make} ${valuation.identity.model} ${valuation.identity.modelYear}`,
      baseline: null,
      recovery: null,
      events: [{ at: offer.offerDate, type: 'created' }],
    });
    setStatus(valuation.id, 'offered');
    toast(t('toast.offerCreated'));
    onClose();
    navigate(`/transactions/${id}`);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('offer.create.title')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" onClick={submit}>{t('offer.create')}</Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="rounded-xl bg-accent2/10 text-accent2 text-xs px-3 py-2 flex gap-2">
          <Lock size={13} className="shrink-0 mt-px" />
          {t('offer.internalGuide', { ceiling: fmt.eur(ceiling) })}
        </div>
        <Field label={t('common.supplier')} error={tried ? supplierErr : null} htmlFor="o-sup">
          <Select id="o-sup" value={supplierId} onChange={setSupplierId} options={suppliers.map((s) => ({ value: s.id, label: s.name }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('offer.price')} error={tried ? priceErr : null} htmlFor="o-price">
            <input id="o-price" className={clsx('input tabular', tried && priceErr && 'input-invalid')} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label={t('offer.validity')} error={tried ? validityErr : null} htmlFor="o-valid">
            <input id="o-valid" className={clsx('input tabular', tried && validityErr && 'input-invalid')} inputMode="numeric" value={validity} onChange={(e) => setValidity(e.target.value)} />
          </Field>
        </div>
        {Number.isFinite(p) && p > ceiling && (
          <p className="text-xs text-warn flex gap-1.5"><AlertTriangle size={13} className="shrink-0 mt-px" />{t('offer.aboveCeiling')}</p>
        )}
        <fieldset>
          <legend className="text-xs font-medium text-muted mb-1.5">{t('offer.conditions')}</legend>
          <div className="space-y-1.5">
            {OFFER_CONDITION_KEYS.map((k) => (
              <label key={k} className="flex gap-2 text-sm items-start">
                <input
                  type="checkbox"
                  className="mt-1 accent-[rgb(var(--c-accent))]"
                  checked={conds.includes(k)}
                  onChange={(e) => setConds((c) => (e.target.checked ? [...c, k] : c.filter((x) => x !== k)))}
                />
                {t(k as TranslationKey)}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={t('offer.custom')} htmlFor="o-custom">
          <textarea id="o-custom" className="input h-20 py-2" maxLength={500} value={custom} onChange={(e) => setCustom(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}
