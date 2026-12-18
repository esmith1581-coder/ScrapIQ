import { en, type TranslationKey } from './locales/en';
import { lv } from './locales/lv';
import { lt } from './locales/lt';
import { et } from './locales/et';
import type { Language } from '../types/domain';

export type { TranslationKey };
export type Dictionary = Record<TranslationKey, string>;

export const DICTIONARIES: Record<Language, Dictionary> = { en, lv, lt, et };
export const LANGUAGES: Language[] = ['en', 'lv', 'lt', 'et'];

export const LOCALE_TAG: Record<Language, string> = {
  en: 'en-IE',
  lv: 'lv-LV',
  lt: 'lt-LT',
  et: 'et-EE',
};

export type Params = Record<string, string | number>;

export function translate(lang: Language, key: TranslationKey, params?: Params): string {
  const dict = DICTIONARIES[lang] ?? en;
  let s: string = dict[key] ?? en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  }
  return s;
}

export function makeFormatters(lang: Language) {
  const tag = LOCALE_TAG[lang];
  const eur0 = new Intl.NumberFormat(tag, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, minimumFractionDigits: 0 });
  const eur2 = new Intl.NumberFormat(tag, { style: 'currency', currency: 'EUR', maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const num0 = new Intl.NumberFormat(tag, { maximumFractionDigits: 0 });
  const num1 = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
  const num2 = new Intl.NumberFormat(tag, { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const pct1 = new Intl.NumberFormat(tag, { style: 'percent', maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(tag, { year: 'numeric', month: 'short', day: 'numeric' });
  const dateTime = new Intl.DateTimeFormat(tag, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const time = new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const safe = (n: number) => (Number.isFinite(n) ? n : 0);
  return {
    eur: (n: number) => eur0.format(Math.round(safe(n))),
    eur2: (n: number) => eur2.format(safe(n)),
    signedEur: (n: number) => (n > 0.5 ? '+' : '') + eur0.format(Math.round(safe(n))),
    num: (n: number) => num0.format(safe(n)),
    num1: (n: number) => num1.format(safe(n)),
    num2: (n: number) => num2.format(safe(n)),
    pct: (n: number | null) => (n === null || !Number.isFinite(n) ? '—' : pct1.format(n)),
    signedPct: (n: number) => (n > 0 ? '+' : '') + pct1.format(n),
    date: (iso: string) => date.format(new Date(iso)),
    dateTime: (iso: string) => dateTime.format(new Date(iso)),
    time: (iso: string) => time.format(new Date(iso)),
  };
}

export type Formatters = ReturnType<typeof makeFormatters>;
