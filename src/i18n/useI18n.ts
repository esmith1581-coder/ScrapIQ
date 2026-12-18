import { useMemo } from 'react';
import { usePrefs } from '../store/prefs';
import { makeFormatters, translate, type Params, type TranslationKey } from './index';

export function useI18n() {
  const lang = usePrefs((s) => s.language);
  return useMemo(
    () => ({
      lang,
      t: (key: TranslationKey, params?: Params) => translate(lang, key, params),
      fmt: makeFormatters(lang),
    }),
    [lang],
  );
}

export type T = ReturnType<typeof useI18n>['t'];
