import type { SupplierOfferDocument as Doc } from '../../types/domain';
import { useI18n } from '../../i18n/useI18n';
import type { TranslationKey } from '../../i18n';
import { LogoMark } from '../../components/layout/Logo';

/** Supplier-facing offer. Receives only the whitelisted SupplierOfferDocument, never internal valuation data. */
export function SupplierOfferView({ doc }: { doc: Doc }) {
  const { t, fmt } = useI18n();
  return (
    <article id="offer-doc" className="bg-white text-slate-900 rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 text-sm">
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs uppercase tracking-widest text-slate-500">{t('offerdoc.title')}</div>
          <div className="text-xl font-semibold mt-1">{doc.company.name}</div>
          <div className="text-xs text-slate-500">{doc.company.address}</div>
          <div className="text-xs text-slate-500">{doc.company.email} · {doc.company.phone} · {t('offerdoc.regNo')} {doc.company.registrationNo}</div>
        </div>
        <div className="text-right text-xs space-y-0.5">
          <div><span className="text-slate-500">{t('offerdoc.number')}</span> <b>{doc.offerNumber}</b></div>
          <div><span className="text-slate-500">{t('offerdoc.date')}</span> {fmt.date(doc.offerDate)}</div>
          <div><span className="text-slate-500">{t('offerdoc.valid')}</span> <b>{fmt.date(doc.validUntil)}</b></div>
        </div>
      </header>
      <div className="grid sm:grid-cols-2 gap-6 py-5">
        <section>
          <div className="text-xs uppercase tracking-widest text-slate-500 mb-1">{t('offerdoc.to')}</div>
          <div className="font-medium">{doc.supplier.name}</div>
          <div className="text-slate-600">{doc.supplier.contactName}</div>
          <div className="text-slate-600">{doc.supplier.email} · {doc.supplier.phone}</div>
          <div className="text-slate-600">{t(`country.${doc.supplier.country}` as TranslationKey)}</div>
        </section>
        <section>
          <div className="text-xs uppercase tracking-widest text-slate-500 mb-1">{t('offerdoc.vehicle')}</div>
          <div className="font-medium">{doc.vehicle.make} {doc.vehicle.model} {doc.vehicle.modelYear}</div>
          <div className="text-slate-600">{t('id.field.vin')}: <span className="font-mono">{doc.vehicle.vin}</span></div>
          <div className="text-slate-600">{t(`body.${doc.vehicle.bodyStyle}` as TranslationKey)} · {t(`fuel.${doc.vehicle.fuelType}` as TranslationKey)}</div>
        </section>
      </div>
      <section className="rounded-xl bg-slate-50 border border-slate-200 px-5 py-4 flex items-center justify-between">
        <span className="text-slate-600">{t('offerdoc.price')}</span>
        <span className="text-2xl font-semibold tabular">{fmt.eur(doc.offerPriceEUR)}</span>
      </section>
      <section className="py-5">
        <div className="text-xs uppercase tracking-widest text-slate-500 mb-2">{t('offerdoc.conditions')}</div>
        <ol className="list-decimal pl-5 space-y-1 text-slate-700">
          {doc.conditionKeys.map((k) => (
            <li key={k}>{t(k as TranslationKey)}</li>
          ))}
          {doc.customConditions && <li>{doc.customConditions}</li>}
        </ol>
      </section>
      <footer className="pt-4 border-t border-slate-200 grid sm:grid-cols-2 gap-6 items-end">
        <div>
          <div className="h-10 border-b border-slate-400 w-56" />
          <div className="text-xs text-slate-500 mt-1">{t('offerdoc.signature')} · {doc.company.name}</div>
        </div>
        <div className="text-[11px] text-slate-500 sm:text-right">
          <p>{t('offerdoc.footer')}</p>
          <p className="mt-1 inline-flex items-center gap-1.5">
            <LogoMark size={14} /> ScrapIQ · {t('offerdoc.demoNote')}
          </p>
        </div>
      </footer>
    </article>
  );
}
