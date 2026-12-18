import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { Plus, Pencil, Trash2, RotateCcw, PlayCircle, Pause, Play, Database, CheckCircle2 } from 'lucide-react';
import type { CompanyProfile, ComponentCategory, ComponentCondition, CountryCode, Language, MaterialId, MarketScenarioId, Supplier, ThemeMode } from '../../types/domain';
import { CONDITIONS } from '../../types/domain';
import { Badge, Button, Card, Dialog, Field, Hint, NumberInput, PageHeader, SectionTitle, Segmented, Select, Toggle } from '../../components/ui';
import { TxBadge } from '../../components/valuation/badges';
import { VehicleIllustration } from '../../components/vehicle/VehicleIllustration';
import { useI18n } from '../../i18n/useI18n';
import { LANGUAGES, type TranslationKey } from '../../i18n';
import { useSettings } from '../../store/settings';
import { usePrefs } from '../../store/prefs';
import { useUI } from '../../store/ui';
import { useMarket } from '../../store/market';
import { useValuations } from '../../store/valuations';
import { useTransactions } from '../../store/transactions';
import { useCopilot } from '../../store/copilot';
import { COUNTRY_CODES } from '../../data/country-profiles';
import { COMMODITY_IDS, MARKET_SCENARIOS } from '../../data/market-data';
import { DEMO_VEHICLES } from '../../data/demo-vehicles';
import { buildSeed } from '../../data/seed';
import { useLoadScenario } from '../demo/useLoadScenario';
import { uid } from '../../utils/random';

type Tab = 'general' | 'financial' | 'countries' | 'suppliers' | 'valuation' | 'demo';
const TABS: Tab[] = ['general', 'financial', 'countries', 'suppliers', 'valuation', 'demo'];

export function SettingsPage() {
  const { t } = useI18n();
  const { tab: param } = useParams();
  const navigate = useNavigate();
  const tab: Tab = TABS.includes(param as Tab) ? (param as Tab) : 'general';
  return (
    <div className="max-w-5xl">
      <PageHeader title={t('set.title')} sub={t('set.subtitle')} />
      <Segmented<Tab> value={tab} onChange={(v) => navigate(`/settings/${v}`)} className="mb-4" options={TABS.map((x) => ({ value: x, label: t(`set.tab.${x}` as TranslationKey) }))} />
      {tab !== 'demo' && tab !== 'general' && <p className="text-xs text-muted mb-4">{t('set.openNote')}</p>}
      {tab === 'general' && <General />}
      {tab === 'financial' && <Financial />}
      {tab === 'countries' && <CountryPolicies />}
      {tab === 'suppliers' && <Suppliers />}
      {tab === 'valuation' && <ValuationSettings />}
      {tab === 'demo' && <DemoSettings />}
    </div>
  );
}

function useResetConfirm() {
  const { t } = useI18n();
  const confirm = useUI((s) => s.requestConfirm);
  const toast = useUI((s) => s.toast);
  return (fn: () => void) =>
    confirm({ title: t('set.resetDefaults'), text: t('set.resetConfirm'), onConfirm: () => { fn(); toast(t('toast.reset')); } });
}

function NumRow({ label, value, onCommit, min, max, step, suffix, help, pct }: { label: string; value: number; onCommit: (n: number) => void; min: number; max: number; step?: number; suffix?: string; help?: string; pct?: boolean }) {
  const id = `n-${label.replace(/\W+/g, '-')}`;
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-t border-line/50 first:border-0">
      <label htmlFor={id} className="text-sm flex items-center gap-1 min-w-0">
        <span className="truncate">{label}</span>
        {help && <Hint text={help} />}
      </label>
      <NumberInput
        id={id}
        className="w-32 shrink-0"
        value={pct ? Math.round(value * 10000) / 100 : value}
        min={pct ? min * 100 : min}
        max={pct ? max * 100 : max}
        step={step}
        suffix={pct ? '%' : suffix}
        onCommit={(n) => onCommit(pct ? n / 100 : n)}
      />
    </div>
  );
}

function TextRow({ label, value, onCommit, type = 'text', required }: { label: string; value: string; onCommit: (s: string) => void; type?: string; required?: boolean }) {
  const { t } = useI18n();
  const [v, setV] = useState(value);
  const [err, setErr] = useState<string | null>(null);
  const id = `t-${label.replace(/\W+/g, '-')}`;
  return (
    <Field label={label} error={err} htmlFor={id}>
      <input
        id={id}
        type={type}
        className={clsx('input', err && 'input-invalid')}
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => {
          if (required && !v.trim()) return setErr(t('id.error.required'));
          if (type === 'email' && v && !/^\S+@\S+\.\S+$/.test(v)) return setErr(t('id.error.required'));
          setErr(null);
          if (v !== value) onCommit(v.trim());
        }}
      />
    </Field>
  );
}

function General() {
  const { t } = useI18n();
  const company = useSettings((s) => s.company);
  const setCompany = useSettings((s) => s.setCompany);
  const resetCompany = useSettings((s) => s.resetCompany);
  const lang = usePrefs((s) => s.language);
  const setLanguage = usePrefs((s) => s.setLanguage);
  const theme = usePrefs((s) => s.theme);
  const setTheme = usePrefs((s) => s.setTheme);
  const toast = useUI((s) => s.toast);
  const reset = useResetConfirm();
  const commit = (p: Partial<CompanyProfile>) => {
    setCompany(p);
    toast(t('set.saved'));
  };
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card className="card-pad space-y-3">
        <SectionTitle title={t('set.company')} action={<Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={() => reset(resetCompany)}>{t('set.resetDefaults')}</Button>} />
        <TextRow key={`n${company.name}`} label={t('set.companyName')} value={company.name} required onCommit={(name) => commit({ name })} />
        <TextRow key={`a${company.address}`} label={t('set.address')} value={company.address} onCommit={(address) => commit({ address })} />
        <div className="grid sm:grid-cols-2 gap-3">
          <TextRow key={`e${company.email}`} label={t('set.email')} type="email" value={company.email} onCommit={(email) => commit({ email })} />
          <TextRow key={`p${company.phone}`} label={t('set.phone')} value={company.phone} onCommit={(phone) => commit({ phone })} />
        </div>
        <TextRow key={`r${company.registrationNo}`} label={t('set.regNo')} value={company.registrationNo} onCommit={(registrationNo) => commit({ registrationNo })} />
      </Card>
      <Card className="card-pad space-y-3">
        <SectionTitle title={t('set.preferences')} />
        <Field label={t('set.defaultCountry')} htmlFor="g-country">
          <Select<CountryCode> id="g-country" value={company.country} onChange={(country) => commit({ country })} options={COUNTRY_CODES.map((c) => ({ value: c, label: t(`country.${c}` as TranslationKey) }))} />
        </Field>
        <Field label={t('set.currency')} htmlFor="g-cur">
          <Select id="g-cur" value="EUR" onChange={() => undefined} options={[{ value: 'EUR', label: 'EUR (€)' }]} disabled />
        </Field>
        <Field label={t('set.language')} htmlFor="g-lang">
          <Select<Language> id="g-lang" value={lang} onChange={setLanguage} options={LANGUAGES.map((l) => ({ value: l, label: t(`lang.${l}` as TranslationKey) }))} />
        </Field>
        <Field label={t('set.theme')} htmlFor="g-theme">
          <Select<ThemeMode> id="g-theme" value={theme} onChange={setTheme} options={[{ value: 'dark', label: t('set.theme.dark') }, { value: 'light', label: t('set.theme.light') }]} />
        </Field>
      </Card>
    </div>
  );
}

function CountryPicker({ value, onChange }: { value: CountryCode; onChange: (c: CountryCode) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted">{t('set.editingCountry')}</span>
      <Segmented<CountryCode> size="sm" value={value} onChange={onChange} options={COUNTRY_CODES.map((c) => ({ value: c, label: t(`country.${c}` as TranslationKey) }))} />
    </div>
  );
}

function Financial() {
  const { t } = useI18n();
  const rules = useSettings((s) => s.rules);
  const setRules = useSettings((s) => s.setRules);
  const countries = useSettings((s) => s.countries);
  const setCountry = useSettings((s) => s.setCountry);
  const resetFinancial = useSettings((s) => s.resetFinancial);
  const companyCountry = useSettings((s) => s.company.country);
  const [code, setCode] = useState<CountryCode>(companyCountry);
  const reset = useResetConfirm();
  const c = countries[code];
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card className="card-pad">
        <SectionTitle title={t('set.tab.financial')} action={<Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={() => reset(resetFinancial)}>{t('set.resetDefaults')}</Button>} />
        <NumRow label={t('fin.targetMargin')} help={t('fin.targetMargin.help')} value={rules.targetMargin} pct min={0} max={0.8} onCommit={(targetMargin) => setRules({ targetMargin })} />
        <NumRow label={t('fin.riskReserve')} help={t('fin.riskReserve.help')} value={rules.riskReserveMultiplier} min={0} max={3} step={0.05} suffix="×" onCommit={(riskReserveMultiplier) => setRules({ riskReserveMultiplier })} />
        <NumRow label={t('fin.validity')} value={rules.offerValidityDays} min={1} max={90} onCommit={(offerValidityDays) => setRules({ offerValidityDays: Math.round(offerValidityDays) })} />
        <NumRow label={t('fin.salesPct')} value={rules.salesHandlingPct} pct min={0} max={0.5} onCommit={(salesHandlingPct) => setRules({ salesHandlingPct })} />
        <NumRow label={t('fin.salesFixed')} value={rules.salesFixedPerPartEUR} min={0} max={200} suffix="€" onCommit={(salesFixedPerPartEUR) => setRules({ salesFixedPerPartEUR })} />
        <NumRow label={t('fin.other')} value={rules.otherDirectCostEUR} min={0} max={1000} suffix="€" onCommit={(otherDirectCostEUR) => setRules({ otherDirectCostEUR })} />
      </Card>
      <Card className="card-pad">
        <SectionTitle title={t('fin.countryCosts')} />
        <CountryPicker value={code} onChange={setCode} />
        <div className="mt-3">
          <NumRow label={t('fin.labour')} value={c.labourRatePerHour} min={1} max={150} step={0.5} suffix="€" onCommit={(labourRatePerHour) => setCountry(code, { labourRatePerHour })} />
          <NumRow label={t('fin.processing')} value={c.hulkProcessingPerTonneEUR} min={0} max={500} suffix="€" onCommit={(hulkProcessingPerTonneEUR) => setCountry(code, { hulkProcessingPerTonneEUR })} />
          <NumRow label={t('fin.disposal')} value={c.depollutionCostEUR} min={0} max={1000} suffix="€" onCommit={(depollutionCostEUR) => setCountry(code, { depollutionCostEUR })} />
          <NumRow label={t('fin.hv')} value={c.hvBatteryHandlingEUR} min={0} max={2000} suffix="€" onCommit={(hvBatteryHandlingEUR) => setCountry(code, { hvBatteryHandlingEUR })} />
          <NumRow label={t('fin.storage')} value={c.storagePerUnitDayEUR} min={0} max={5} step={0.01} suffix="€" onCommit={(storagePerUnitDayEUR) => setCountry(code, { storagePerUnitDayEUR })} />
          <NumRow label={t('fin.transport')} value={c.transportCostEUR} min={0} max={1000} suffix="€" onCommit={(transportCostEUR) => setCountry(code, { transportCostEUR })} />
        </div>
      </Card>
    </div>
  );
}

const MAKES = ['Volkswagen', 'Toyota', 'BMW', 'Tesla', 'Mercedes-Benz', 'Škoda', 'Opel'];
const CATS: ComponentCategory[] = ['drivetrain', 'emissions', 'electrical', 'chassis', 'body', 'interior'];

function CountryPolicies() {
  const { t } = useI18n();
  const countries = useSettings((s) => s.countries);
  const setCountry = useSettings((s) => s.setCountry);
  const resetCountry = useSettings((s) => s.resetCountry);
  const [code, setCode] = useState<CountryCode>('LV');
  const reset = useResetConfirm();
  const c = countries[code];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CountryPicker value={code} onChange={setCode} />
        <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={() => reset(() => resetCountry(code))}>{t('set.resetDefaults')}</Button>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="card-pad">
          <SectionTitle title={t('pol.realization')} sub={t('pol.realization.help')} />
          {(COMMODITY_IDS as MaterialId[]).map((m) => (
            <NumRow key={m} label={t(`mat.${m}` as TranslationKey)} value={c.realization[m]} pct min={0} max={1.5} onCommit={(n) => setCountry(code, { realization: { ...c.realization, [m]: n } })} />
          ))}
        </Card>
        <div className="space-y-4">
          <Card className="card-pad">
            <SectionTitle title={t('pol.policy')} />
            <NumRow label={t('pol.cap')} value={c.policy.maxPurchaseCapEUR} min={0} max={100000} suffix="€" onCommit={(n) => setCountry(code, { policy: { ...c.policy, maxPurchaseCapEUR: n } })} />
            <NumRow label={t('pol.deduction')} value={c.policy.ceilingDeductionPct} pct min={0} max={0.5} onCommit={(n) => setCountry(code, { policy: { ...c.policy, ceilingDeductionPct: n } })} />
            <NumRow label={t('pol.inspectionAbove')} value={c.policy.inspectionAboveEUR} min={0} max={100000} suffix="€" onCommit={(n) => setCountry(code, { policy: { ...c.policy, inspectionAboveEUR: n } })} />
          </Card>
          <Card className="card-pad">
            <SectionTitle title={t('pol.partsMarket')} />
            <NumRow label={t('pol.partsPrice')} value={c.partsPriceFactor} min={0.3} max={2} step={0.01} suffix="×" onCommit={(partsPriceFactor) => setCountry(code, { partsPriceFactor })} />
            <NumRow label={t('pol.daysFactor')} value={c.daysToSaleFactor} min={0.3} max={3} step={0.01} suffix="×" onCommit={(daysToSaleFactor) => setCountry(code, { daysToSaleFactor })} />
          </Card>
          <Card className="card-pad">
            <SectionTitle title={t('pol.popularity')} />
            {MAKES.map((m) => (
              <NumRow key={m} label={m} value={c.makePopularity[m] ?? 0.9} min={0.1} max={2} step={0.05} suffix="×" onCommit={(n) => setCountry(code, { makePopularity: { ...c.makePopularity, [m]: n } })} />
            ))}
          </Card>
          <Card className="card-pad">
            <SectionTitle title={t('pol.categoryDemand')} />
            {CATS.map((k) => (
              <NumRow key={k} label={t(`cat.${k}` as TranslationKey)} value={c.categoryDemand[k]} min={0.1} max={2} step={0.05} suffix="×" onCommit={(n) => setCountry(code, { categoryDemand: { ...c.categoryDemand, [k]: n } })} />
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Suppliers() {
  const { t, fmt } = useI18n();
  const suppliers = useSettings((s) => s.suppliers);
  const upsert = useSettings((s) => s.upsertSupplier);
  const del = useSettings((s) => s.deleteSupplier);
  const txs = useTransactions((s) => s.transactions);
  const confirm = useUI((s) => s.requestConfirm);
  const toast = useUI((s) => s.toast);
  const [edit, setEdit] = useState<Supplier | null>(null);
  const navigate = useNavigate();
  return (
    <Card className="card-pad">
      <SectionTitle
        title={t('sup.title')}
        action={
          <Button size="sm" variant="primary" icon={<Plus size={14} />} onClick={() => setEdit({ id: uid('sup'), name: '', country: 'LV', contactName: '', email: '', phone: '', terms: '', priceAdjustmentPct: 0, fixedDiscountEUR: 0, transport: 'we_collect', notes: '', internalScore: 50 })}>
            {t('sup.add')}
          </Button>
        }
      />
      <div className="space-y-2">
        {suppliers.map((s) => {
          const hist = txs.filter((x) => x.supplierId === s.id);
          return (
            <div key={s.id} className="rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium">{s.name}</div>
                  <div className="text-[11px] text-muted">
                    {t(`country.${s.country}` as TranslationKey)} · {s.terms || '—'} · {t(`sup.transport.${s.transport}` as TranslationKey)}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <Badge tone={s.priceAdjustmentPct < 0 ? 'warn' : s.priceAdjustmentPct > 0 ? 'accent' : 'neutral'}>{t('sup.adjustment')}: {fmt.signedPct(s.priceAdjustmentPct / 100)}</Badge>
                    {s.fixedDiscountEUR > 0 && <Badge tone="warn">{t('sup.discount')}: {fmt.eur(s.fixedDiscountEUR)}</Badge>}
                    <Badge tone="neutral">{t('sup.score')}: {s.internalScore}</Badge>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" icon={<Pencil size={13} />} onClick={() => setEdit(s)}>{t('common.edit')}</Button>
                  <Button size="sm" variant="ghost" aria-label={t('common.delete')} onClick={() => confirm({ title: t('sup.deleteTitle'), text: t('sup.deleteText'), danger: true, confirmLabel: t('common.delete'), onConfirm: () => { del(s.id); toast(t('toast.deleted'), 'info'); } })}>
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
              <div className="mt-2">
                <div className="text-[11px] text-muted mb-1">{t('sup.history')}</div>
                {hist.length === 0 ? (
                  <p className="text-xs text-muted">{t('sup.noHistory')}</p>
                ) : (
                  <ul className="flex flex-wrap gap-1.5">
                    {hist.map((h) => (
                      <li key={h.id}>
                        <button onClick={() => navigate(`/transactions/${h.id}`)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2 py-1 text-[11px] hover:bg-elevated">
                          {h.vehicleLabel} · {fmt.eur(h.agreedPriceEUR ?? h.offer.offerPriceEUR)} <TxBadge status={h.status} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {edit && <SupplierDialog supplier={edit} onClose={() => setEdit(null)} onSave={(s) => { upsert(s); setEdit(null); toast(t('toast.supplierSaved')); }} />}
    </Card>
  );
}

function SupplierDialog({ supplier, onClose, onSave }: { supplier: Supplier; onClose: () => void; onSave: (s: Supplier) => void }) {
  const { t } = useI18n();
  const [s, setS] = useState<Supplier>(supplier);
  const [tried, setTried] = useState(false);
  const nameErr = !s.name.trim() ? t('id.error.required') : null;
  const adjErr = !(s.priceAdjustmentPct >= -50 && s.priceAdjustmentPct <= 50) ? t('set.invalid', { min: -50, max: 50 }) : null;
  const discErr = !(s.fixedDiscountEUR >= 0 && s.fixedDiscountEUR <= 10000) ? t('set.invalid', { min: 0, max: 10000 }) : null;
  const scoreErr = !(s.internalScore >= 0 && s.internalScore <= 100) ? t('set.invalid', { min: 0, max: 100 }) : null;
  const set = (p: Partial<Supplier>) => setS((x) => ({ ...x, ...p }));
  const submit = () => {
    setTried(true);
    if (nameErr || adjErr || discErr || scoreErr) return;
    onSave({ ...s, name: s.name.trim() });
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={supplier.name ? supplier.name : t('sup.new')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" onClick={submit}>{t('common.save')}</Button>
        </>
      }
    >
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <Field label={t('sup.name')} error={tried ? nameErr : null} htmlFor="s-name">
            <input id="s-name" className="input" value={s.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
        </div>
        <Field label={t('common.country')} htmlFor="s-country">
          <Select<CountryCode> id="s-country" value={s.country} onChange={(country) => set({ country })} options={COUNTRY_CODES.map((c) => ({ value: c, label: t(`country.${c}` as TranslationKey) }))} />
        </Field>
        <Field label={t('sup.contact')} htmlFor="s-contact">
          <input id="s-contact" className="input" value={s.contactName} onChange={(e) => set({ contactName: e.target.value })} />
        </Field>
        <Field label={t('set.email')} htmlFor="s-email">
          <input id="s-email" type="email" className="input" value={s.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label={t('set.phone')} htmlFor="s-phone">
          <input id="s-phone" className="input" value={s.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label={t('sup.terms')} htmlFor="s-terms">
            <input id="s-terms" className="input" value={s.terms} onChange={(e) => set({ terms: e.target.value })} />
          </Field>
        </div>
        <Field label={t('sup.adjustment')} error={tried ? adjErr : null} htmlFor="s-adj">
          <input id="s-adj" className="input tabular" inputMode="decimal" value={s.priceAdjustmentPct} onChange={(e) => set({ priceAdjustmentPct: Number(e.target.value) })} />
        </Field>
        <Field label={t('sup.discount')} error={tried ? discErr : null} htmlFor="s-disc">
          <input id="s-disc" className="input tabular" inputMode="decimal" value={s.fixedDiscountEUR} onChange={(e) => set({ fixedDiscountEUR: Number(e.target.value) })} />
        </Field>
        <Field label={t('sup.transport')} htmlFor="s-tr">
          <Select<Supplier['transport']> id="s-tr" value={s.transport} onChange={(transport) => set({ transport })} options={[{ value: 'we_collect', label: t('sup.transport.we_collect') }, { value: 'supplier_delivers', label: t('sup.transport.supplier_delivers') }]} />
        </Field>
        <Field label={t('sup.score')} error={tried ? scoreErr : null} htmlFor="s-score">
          <input id="s-score" className="input tabular" inputMode="numeric" value={s.internalScore} onChange={(e) => set({ internalScore: Number(e.target.value) })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label={t('sup.notes')} htmlFor="s-notes">
            <textarea id="s-notes" className="input h-20 py-2" value={s.notes} onChange={(e) => set({ notes: e.target.value })} />
          </Field>
        </div>
      </div>
    </Dialog>
  );
}

function ValuationSettings() {
  const { t } = useI18n();
  const rules = useSettings((s) => s.rules);
  const setRules = useSettings((s) => s.setRules);
  const resetRules = useSettings((s) => s.resetRules);
  const reset = useResetConfirm();
  const condList = CONDITIONS.filter((c) => c !== 'missing') as ComponentCondition[];
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={() => reset(resetRules)}>{t('set.resetDefaults')}</Button>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="card-pad">
          <SectionTitle title={t('vs.conditionFactors')} />
          {condList.map((c) => (
            <NumRow key={c} label={t(`cond.${c}` as TranslationKey)} value={rules.conditionPriceFactors[c]} pct min={0} max={1.2} onCommit={(n) => setRules({ conditionPriceFactors: { ...rules.conditionPriceFactors, [c]: n } })} />
          ))}
        </Card>
        <Card className="card-pad">
          <SectionTitle title={t('vs.sellFactors')} />
          {condList.map((c) => (
            <NumRow key={c} label={t(`cond.${c}` as TranslationKey)} value={rules.conditionSellFactors[c]} pct min={0} max={1.2} onCommit={(n) => setRules({ conditionSellFactors: { ...rules.conditionSellFactors, [c]: n } })} />
          ))}
        </Card>
        <Card className="card-pad">
          <SectionTitle title={t('vs.yields')} />
          {COMMODITY_IDS.map((m) => (
            <NumRow key={m} label={t(`mat.${m}` as TranslationKey)} value={rules.recoveryYields[m]} pct min={0} max={1} onCommit={(n) => setRules({ recoveryYields: { ...rules.recoveryYields, [m]: n } })} />
          ))}
        </Card>
        <Card className="card-pad">
          <SectionTitle title={t('vs.uncertainty')} />
          <NumRow label={t('vs.unverifiedPresence')} value={rules.unverifiedPresenceProbability} pct min={0} max={1} onCommit={(unverifiedPresenceProbability) => setRules({ unverifiedPresenceProbability })} />
          <NumRow label={t('vs.unverifiedUnc')} value={rules.unverifiedUncertaintyAdd} pct min={0} max={1} onCommit={(unverifiedUncertaintyAdd) => setRules({ unverifiedUncertaintyAdd })} />
          <NumRow label={t('vs.costUnc')} value={rules.costUncertainty} pct min={0} max={1} onCommit={(costUncertainty) => setRules({ costUncertainty })} />
          <NumRow label={t('vs.hybridMin')} value={rules.hybridMinIncrementEUR} min={0} max={1000} suffix="€" onCommit={(hybridMinIncrementEUR) => setRules({ hybridMinIncrementEUR })} />
          <NumRow label={t('vs.minConfidence')} value={rules.minConfidence} min={0} max={100} onCommit={(minConfidence) => setRules({ minConfidence })} />
          <NumRow label={t('vs.critical')} value={rules.criticalVerificationValueEUR} min={0} max={10000} suffix="€" onCommit={(criticalVerificationValueEUR) => setRules({ criticalVerificationValueEUR })} />
          <NumRow label={t('vs.negotiation')} value={rules.negotiationBandPct} pct min={0} max={1} onCommit={(negotiationBandPct) => setRules({ negotiationBandPct })} />
        </Card>
      </div>
    </div>
  );
}

function DemoSettings() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const demoMode = usePrefs((s) => s.demoMode);
  const setDemoMode = usePrefs((s) => s.setDemoMode);
  const paused = useMarket((s) => s.paused);
  const setPaused = useMarket((s) => s.setPaused);
  const resetMarket = useMarket((s) => s.reset);
  const scenario = useMarket((s) => s.scenario);
  const setScenario = useMarket((s) => s.setScenario);
  const resetFinancial = useSettings((s) => s.resetFinancial);
  const resetVals = useValuations((s) => s.resetAll);
  const resetTxs = useTransactions((s) => s.resetAll);
  const clearCopilot = useCopilot((s) => s.clearAll);
  const valuations = useValuations((s) => s.valuations);
  const txs = useTransactions((s) => s.transactions);
  const confirm = useUI((s) => s.requestConfirm);
  const toast = useUI((s) => s.toast);
  const askCopilot = useUI((s) => s.askCopilot);
  const loadScenario = useLoadScenario();
  const [done, setDone] = useState<Set<number>>(new Set());

  const latestPassat = valuations.find((v) => v.vehicleProfileKey === 'passat' && v.status === 'draft');
  const completedTx = txs.find((x) => x.recovery?.stage === 'completed');
  const openTx = txs.find((x) => x.valuationId === latestPassat?.id);
  const go = (i: number) => {
    setDone((d) => new Set(d).add(i));
    const vid = latestPassat?.id;
    switch (i) {
      case 1: return loadScenario('passat');
      case 2: return navigate('/valuations/new?method=photo&demo=passat');
      case 3: return vid ? navigate(`/valuations/${vid}/inspection`) : loadScenario('passat');
      case 4: case 5: case 8: return vid && navigate(`/valuations/${vid}/decision`);
      case 6: setScenario('palladium_correction'); toast(t('scen.palladium_correction'), 'info'); return vid && navigate(`/valuations/${vid}/decision`);
      case 7: return vid && navigate(`/valuations/${vid}/inspection`);
      case 9: return vid && (navigate(`/valuations/${vid}/decision`), askCopilot(t('q.whyGeneric')));
      case 10: return vid && navigate(`/valuations/${vid}/decision`);
      case 11: return openTx ? navigate(`/transactions/${openTx.id}`) : navigate('/transactions');
      case 12: return completedTx ? navigate(`/transactions/${completedTx.id}`) : navigate('/transactions');
    }
  };

  return (
    <div className="space-y-4">
      <Card className="card-pad flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">{t('demo.title')}</h2>
          <p className="text-xs text-muted">{t('demo.subtitle')}</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          {t('demo.enabled')}
          <Toggle checked={demoMode} onChange={setDemoMode} label={t('demo.enabled')} />
        </label>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="card-pad">
          <SectionTitle title={t('demo.guide')} />
          <ol className="space-y-1.5">
            {Array.from({ length: 12 }, (_, k) => k + 1).map((i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-elevated/50">
                <span className="flex items-center gap-2 text-sm">
                  <span className={clsx('h-6 w-6 rounded-full text-[11px] flex items-center justify-center shrink-0', done.has(i) ? 'bg-accent text-onaccent' : 'bg-elevated text-muted')}>
                    {done.has(i) ? <CheckCircle2 size={13} /> : i}
                  </span>
                  {t(`demo.step.${i}` as TranslationKey)}
                </span>
                <Button size="sm" variant="ghost" onClick={() => go(i)} disabled={i > 2 && i < 11 && !latestPassat}>
                  {t('demo.go')}
                </Button>
              </li>
            ))}
          </ol>
        </Card>

        <div className="space-y-4">
          <Card className="card-pad space-y-2">
            <SectionTitle title={t('demo.resetData')} icon={<Database size={15} className="text-muted" />} />
            <Button variant="primary" className="w-full" icon={<PlayCircle size={16} />} onClick={() => loadScenario('passat')}>{t('demo.loadPassat')}</Button>
            <Button className="w-full" icon={paused ? <Play size={15} /> : <Pause size={15} />} onClick={() => setPaused(!paused)}>{paused ? t('demo.resume') : t('demo.pause')}</Button>
            <div>
              <label className="label" htmlFor="demo-scen">{t('demo.applyScenario')}</label>
              <Select<MarketScenarioId> id="demo-scen" className="mt-1" value={scenario} onChange={(s) => { setScenario(s); toast(t(`scen.${s}` as TranslationKey), 'info'); }} options={MARKET_SCENARIOS.map((s) => ({ value: s.id, label: t(`scen.${s.id}` as TranslationKey) }))} />
            </div>
            <Button variant="outline" className="w-full" icon={<RotateCcw size={15} />} onClick={() => confirm({ title: t('demo.resetMarket'), text: t('mk.resetConfirm'), onConfirm: () => { resetMarket(); toast(t('toast.reset')); } })}>{t('demo.resetMarket')}</Button>
            <Button variant="outline" className="w-full" icon={<RotateCcw size={15} />} onClick={() => confirm({ title: t('demo.resetFinancial'), text: t('demo.resetFinancialConfirm'), danger: true, onConfirm: () => { resetFinancial(); toast(t('toast.reset')); } })}>{t('demo.resetFinancial')}</Button>
            <Button variant="danger" className="w-full" icon={<Trash2 size={15} />} onClick={() => confirm({ title: t('demo.resetData'), text: t('demo.resetDataConfirm'), danger: true, onConfirm: () => { const s = buildSeed(); resetVals(s.valuations); resetTxs(s.transactions); clearCopilot(); toast(t('toast.reset')); } })}>{t('demo.resetData')}</Button>
          </Card>
        </div>
      </div>

      <Card className="card-pad">
        <SectionTitle title={t('demo.scenarios')} />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DEMO_VEHICLES.map((v) => (
            <div key={v.id} className="rounded-xl border border-line p-3 flex flex-col">
              <VehicleIllustration body={v.spec.bodyStyle} diagram={v.diagram} color={v.color} damage={v.damage} showGround={false} className="w-full text-fg" />
              <div className="font-medium text-sm mt-1">{v.spec.make} {v.spec.model} {v.spec.modelYear}</div>
              <p className="text-[11px] text-muted mt-0.5 flex-1">{t(v.demo.purposeKey as TranslationKey)}</p>
              <div className="text-[11px] mt-1.5"><span className="text-muted">{t('demo.intended')}:</span> {t(v.demo.intendedOutcomeKey as TranslationKey)}</div>
              <Button size="sm" variant="outline" className="mt-2" icon={<PlayCircle size={13} />} onClick={() => loadScenario(v.profileKey)}>{t('demo.load')}</Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
