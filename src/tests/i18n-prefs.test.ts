import { describe, expect, it } from 'vitest';
import { en } from '../i18n/locales/en';
import { DICTIONARIES, LANGUAGES } from '../i18n';
import { usePrefs } from '../store/prefs';
import { localAdapter, storeKey } from '../services/persistence';

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('internationalisation', () => {
  it('every language has every key, non-empty, with the same placeholders', () => {
    const keys = Object.keys(en);
    for (const lang of LANGUAGES) {
      const dict = DICTIONARIES[lang] as Record<string, string>;
      expect(Object.keys(dict).sort()).toEqual([...keys].sort());
      for (const k of keys) {
        expect(dict[k]?.trim().length, `${lang}:${k}`).toBeGreaterThan(0);
        expect(placeholders(dict[k]), `${lang}:${k}`).toBe(placeholders((en as Record<string, string>)[k]));
      }
    }
  });

  it('non-English dictionaries are actually translated', () => {
    for (const lang of ['lv', 'lt', 'et'] as const) {
      const dict = DICTIONARIES[lang] as Record<string, string>;
      const same = Object.keys(en).filter((k) => dict[k] === (en as Record<string, string>)[k] && /[a-z]{4,}/i.test(dict[k]) && !/^(ScrapIQ|EUR|VIN|ECU)/.test(dict[k]));
      // allow brand names, units and a handful of international terms
      expect(same.length, `${lang} untranslated: ${same.slice(0, 15).join(', ')}`).toBeLessThan(25);
    }
  });
});

describe('preferences persistence', () => {
  it('19. language and theme survive a reload', async () => {
    usePrefs.getState().setLanguage('lt');
    usePrefs.getState().setTheme('light');
    const stored = JSON.parse(localAdapter.getItem(storeKey('prefs')) as string);
    expect(stored.state.language).toBe('lt');
    expect(stored.state.theme).toBe('light');
    // simulate reload: reset in-memory state then rehydrate from storage
    const raw = localAdapter.getItem(storeKey('prefs')) as string;
    usePrefs.setState({ language: 'en', theme: 'dark' }); // persist middleware writes this back
    localAdapter.setItem(storeKey('prefs'), raw); // storage as it was before the "reload"
    await usePrefs.persist.rehydrate();
    expect(usePrefs.getState().language).toBe('lt');
    expect(usePrefs.getState().theme).toBe('light');
  });

  it('invalid persisted preferences fall back to defaults', async () => {
    localAdapter.setItem(storeKey('prefs'), JSON.stringify({ state: { language: 'xx', theme: 'blue' }, version: 1 }));
    usePrefs.setState({ language: 'en', theme: 'dark' });
    await usePrefs.persist.rehydrate();
    expect(usePrefs.getState().language).toBe('en');
    expect(usePrefs.getState().theme).toBe('dark');
  });
});

import { detectIntent } from '../services/copilot';
import { DICTIONARIES as DICTS, translate as tr } from '../i18n';

describe('copilot understands its own suggested questions in every language', () => {
  const expected: [string, Record<string, string | number>, string][] = [
    ['q.whyGeneric', {}, 'why_strategy'],
    ['q.palladium', {}, 'commodity_change'],
    ['q.accept', { price: '€700' }, 'asking_price'],
    ['q.recoverFirst', {}, 'recover_first'],
    ['q.converter', {}, 'component_value'],
    ['q.converterMissing', {}, 'component_missing'],
    ['q.confidence', { level: 'low' }, 'confidence'],
    ['q.improve', {}, 'improve_margin'],
    ['q.breakEven', {}, 'break_even'],
    ['q.labour', {}, 'labour_change'],
    ['q.partoutVsScrap', {}, 'strategy_diff'],
  ];
  for (const lang of Object.keys(DICTS)) {
    it(lang, () => {
      for (const [key, vars, intent] of expected) {
        const q = tr(lang as never, key as never, vars);
        expect(detectIntent(q), `${lang}: ${q}`).toBe(intent);
      }
      const country = tr(lang as never, 'q.country' as never, { country: tr(lang as never, 'country.LT' as never) });
      expect(detectIntent(country), country).toBe('country_compare');
    });
  }
});
