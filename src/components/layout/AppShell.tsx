import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Home, ClipboardList, LineChart, Handshake, Settings, Plus, Moon, Sun, Sparkles, Languages } from 'lucide-react';
import { Wordmark } from './Logo';
import { usePrefs } from '../../store/prefs';
import { useMarket } from '../../store/market';
import { useSettings } from '../../store/settings';
import { useUI } from '../../store/ui';
import { useI18n } from '../../i18n/useI18n';
import { LANGUAGES, type TranslationKey } from '../../i18n';
import { ConfirmHost, IconButton, Toaster } from '../ui';
import { CopilotPanel } from '../copilot/CopilotPanel';
import { storageIssues } from '../../services/persistence';
import type { Language } from '../../types/domain';

const NAV = [
  { to: '/', key: 'nav.home', icon: Home, end: true },
  { to: '/valuations', key: 'nav.valuations', icon: ClipboardList },
  { to: '/markets', key: 'nav.markets', icon: LineChart },
  { to: '/transactions', key: 'nav.transactions', icon: Handshake },
  { to: '/settings', key: 'nav.settings', icon: Settings },
] as const;

const MARKET_TICK_MS = 6000;

function LanguageSelect({ compact }: { compact?: boolean }) {
  const { t, lang } = useI18n();
  const setLanguage = usePrefs((s) => s.setLanguage);
  return (
    <label className={clsx('relative inline-flex items-center', compact ? 'h-10' : 'h-9')}>
      <Languages size={15} className="absolute left-2.5 text-muted pointer-events-none" aria-hidden />
      <select
        aria-label={t('a11y.language')}
        value={lang}
        onChange={(e) => setLanguage(e.target.value as Language)}
        className="h-full appearance-none rounded-xl bg-elevated/70 pl-8 pr-3 text-xs font-semibold uppercase tracking-wide text-fg focus:outline-none focus:ring-2 focus:ring-accent2/60"
      >
        {LANGUAGES.map((l) => (
          <option key={l} value={l}>
            {compact ? l.toUpperCase() : `${l.toUpperCase()} · ${t(`lang.${l}` as TranslationKey)}`}
          </option>
        ))}
      </select>
    </label>
  );
}

function ThemeToggle() {
  const { t } = useI18n();
  const theme = usePrefs((s) => s.theme);
  const toggle = usePrefs((s) => s.toggleTheme);
  return (
    <IconButton label={t('a11y.toggleTheme')} onClick={toggle}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </IconButton>
  );
}

function MarketPulse() {
  const { t } = useI18n();
  const paused = useMarket((s) => s.paused);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className={clsx('h-2 w-2 rounded-full', paused ? 'bg-warn' : 'bg-accent animate-pulse')} aria-hidden />
      {t('home.marketStatus')}: {paused ? t('home.marketPaused') : t('home.marketRunning')}
    </span>
  );
}

export function AppShell() {
  const { t, lang } = useI18n();
  const theme = usePrefs((s) => s.theme);
  const paused = useMarket((s) => s.paused);
  const advance = useMarket((s) => s.advance);
  const country = useSettings((s) => s.company.country);
  const toast = useUI((s) => s.toast);
  const setCopilotOpen = useUI((s) => s.setCopilotOpen);
  const copilotOpen = useUI((s) => s.copilotOpen);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0B1118' : '#F5F7FA');
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(advance, MARKET_TICK_MS);
    return () => clearInterval(id);
  }, [paused, advance]);
  useEffect(() => {
    if (storageIssues.length) {
      toast(t('toast.storageReset'), 'warning');
      storageIssues.length = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="min-h-full lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] bg-accent text-onaccent px-3 py-2 rounded-lg">
        {t('a11y.skip')}
      </a>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line/70 bg-surface/60 backdrop-blur-xl px-4 py-5 no-print">
        <NavLink to="/" className="px-2">
          <Wordmark />
        </NavLink>
        <p className="px-2 mt-1.5 text-[11px] text-muted">{t('brand.tagline')}</p>
        <button
          onClick={() => navigate('/valuations/new')}
          className="mt-6 h-11 rounded-xl bg-accent text-onaccent font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-accent/20 hover:brightness-110 transition"
        >
          <Plus size={18} /> {t('action.newValuation')}
        </button>
        <nav aria-label={t('a11y.mainNav')} className="mt-6 flex flex-col gap-1">
          {NAV.map(({ to, key, icon: Icon, ...rest }) => (
            <NavLink
              key={to}
              to={to}
              end={'end' in rest}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-xl px-3 h-10 text-sm font-medium transition',
                  isActive ? 'bg-elevated text-fg' : 'text-muted hover:text-fg hover:bg-elevated/60',
                )
              }
            >
              <Icon size={18} />
              {t(key as TranslationKey)}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3 px-2">
          <MarketPulse />
          <div className="text-[11px] text-muted">
            {t(`country.${country}` as TranslationKey)} · EUR
          </div>
          <div className="text-[11px] text-muted/80 font-medium">{t('brand.poweredBy')}</div>
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-xl border-b border-line/60 no-print">
        <div className="flex items-center justify-between gap-2 px-4 lg:px-8 h-14">
          <NavLink to="/" className="lg:hidden">
            <Wordmark compact />
          </NavLink>
          <p className="hidden lg:block text-xs text-muted truncate">{t('banner.prototype')}</p>
          <div className="flex items-center gap-1">
            <LanguageSelect compact />
            <ThemeToggle />
            <NavLink to="/settings" className="lg:hidden">
              {({ isActive }) => (
                <span className={clsx('inline-flex h-10 w-10 items-center justify-center rounded-xl', isActive ? 'text-fg bg-elevated' : 'text-muted')}>
                  <Settings size={18} aria-label={t('nav.settings')} />
                </span>
              )}
            </NavLink>
          </div>
        </div>
        <p className="lg:hidden px-4 pb-2 -mt-1 text-[11px] text-muted leading-snug">{t('banner.prototype')}</p>
      </header>

      <main id="main" className="px-4 lg:px-8 pt-5 pb-32 lg:pb-12 max-w-[1440px] mx-auto">
        <div key={location.pathname.split('/').slice(0, 3).join('/')} className="animate-fadein">
          <Outlet />
        </div>
      </main>

      {/* Copilot floating action */}
      {!copilotOpen && (
        <button
          onClick={() => setCopilotOpen(true)}
          aria-label={t('a11y.openCopilot')}
          className="no-print fixed z-50 right-4 bottom-[88px] lg:bottom-6 lg:right-6 h-12 pl-3.5 pr-4 rounded-2xl bg-fg text-bg shadow-xl flex items-center gap-2 text-sm font-semibold hover:scale-[1.03] transition"
        >
          <Sparkles size={18} className="text-accent" />
          <span className="hidden sm:inline">Copilot</span>
        </button>
      )}
      <CopilotPanel />

      {/* Mobile bottom navigation */}
      <nav aria-label={t('a11y.mainNav')} className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/90 backdrop-blur-xl border-t border-line/70 no-print pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-[68px] items-center">
          {[NAV[0], NAV[1]].map(({ to, key, icon: Icon, ...rest }) => (
            <BottomLink key={to} to={to} end={'end' in rest} label={t(key as TranslationKey)} Icon={Icon} />
          ))}
          <div className="flex justify-center">
            <button
              onClick={() => navigate('/valuations/new')}
              aria-label={t('action.newValuation')}
              className="h-12 w-12 -mt-5 rounded-2xl bg-accent text-onaccent shadow-lg shadow-accent/30 flex items-center justify-center active:scale-95 transition"
            >
              <Plus size={24} />
            </button>
          </div>
          {[NAV[2], NAV[3]].map(({ to, key, icon: Icon }) => (
            <BottomLink key={to} to={to} label={t(key as TranslationKey)} Icon={Icon} />
          ))}
        </div>
      </nav>

      <Toaster />
      <ConfirmHost />
    </div>
  );
}

function BottomLink({ to, label, Icon, end }: { to: string; label: string; Icon: typeof Home; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => clsx('flex flex-col items-center justify-center gap-1 text-[10px] font-medium h-full', isActive ? 'text-accent' : 'text-muted')}
    >
      <Icon size={20} />
      <span className="truncate max-w-[72px]">{label}</span>
    </NavLink>
  );
}
