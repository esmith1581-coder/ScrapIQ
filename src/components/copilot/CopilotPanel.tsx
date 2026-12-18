import { useEffect, useMemo, useRef, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Sparkles, X, Send, Trash2, Wand2, Car } from 'lucide-react';
import { useUI } from '../../store/ui';
import { useCopilot } from '../../store/copilot';
import { useValuations } from '../../store/valuations';
import { useI18n } from '../../i18n/useI18n';
import { useValuationData } from '../../features/valuation/useValuationData';
import { answerQuestion, suggestedQuestions, type CopilotContext } from '../../services/copilot';
import type { CopilotMessage } from '../../types/domain';
import type { TranslationKey } from '../../i18n';
import { Badge, IconButton, SimulatedBadge } from '../ui';
import { DecisionBadge } from '../valuation/badges';
import { uid } from '../../utils/random';

export function CopilotPanel() {
  const { t, fmt } = useI18n();
  const open = useUI((s) => s.copilotOpen);
  const setOpen = useUI((s) => s.setCopilotOpen);
  const pending = useUI((s) => s.pendingQuestion);
  const consume = useUI((s) => s.consumeQuestion);
  const toast = useUI((s) => s.toast);
  const ctxId = useUI((s) => s.copilotContextId);
  const valuations = useValuations((s) => s.valuations);
  const setWhatIf = useValuations((s) => s.setWhatIf);
  const whatIf = useValuations((s) => s.whatIf);
  const setComponent = useValuations((s) => s.setComponent);
  const location = useLocation();
  const navigate = useNavigate();
  const routeId = matchPath('/valuations/:id/*', location.pathname)?.params.id;
  const activeId = routeId && routeId !== 'new' ? routeId : ctxId ?? valuations[0]?.id ?? null;
  const data = useValuationData(activeId);
  const conversations = useCopilot((s) => s.conversations);
  const append = useCopilot((s) => s.append);
  const clear = useCopilot((s) => s.clear);
  const messages = activeId ? conversations[activeId] ?? [] : [];
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const ctx: CopilotContext | null = useMemo(
    () => (data ? { input: data.input, result: data.result, live: data.live, t, fmt } : null),
    [data, t, fmt],
  );
  const suggestions = useMemo(() => (ctx ? suggestedQuestions(ctx) : []), [ctx]);

  const ask = (q: string) => {
    if (!q.trim() || !activeId) return;
    const userMsg: CopilotMessage = { id: uid('msg'), role: 'user', at: new Date().toISOString(), text: q.trim() };
    append(activeId, [userMsg]);
    setText('');
    setBusy(true);
    setTimeout(() => {
      const answer = ctx ? answerQuestion(q, ctx) : ({ id: uid('msg'), role: 'assistant', at: new Date().toISOString(), text: t('a.noContext') } as CopilotMessage);
      append(activeId, [answer]);
      setBusy(false);
    }, 420);
  };

  useEffect(() => {
    if (open && pending && ctx) {
      ask(pending);
      consume();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pending, ctx]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, busy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    setTimeout(() => inputRef.current?.focus(), 50);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  if (!open) return null;

  const applyOverrides = (m: CopilotMessage) => {
    if (!activeId || !m.applyOverrides) return;
    const cur = whatIf[activeId] ?? {};
    setWhatIf(activeId, {
      ...cur,
      ...m.applyOverrides,
      commodityMultipliers: { ...(cur.commodityMultipliers ?? {}), ...(m.applyOverrides.commodityMultipliers ?? {}) },
    });
    toast(t('cp.applied'), 'info');
    navigate(`/valuations/${activeId}/whatif`);
  };
  const applyComponent = (m: CopilotMessage) => {
    if (!activeId || !m.applyComponentChange || !data) return;
    const st = data.valuation.componentStates[m.applyComponentChange.componentId];
    setComponent(activeId, m.applyComponentChange.componentId, { ...st, condition: m.applyComponentChange.condition });
    toast(t('cp.appliedComponent'), 'info');
  };
  const canEditComponents = !!data && data.valuation.status === 'draft' && !data.readOnly;

  return (
    <div className="fixed inset-0 z-[60] lg:inset-auto lg:right-0 lg:top-0 lg:bottom-0 lg:w-[440px] no-print">
      <div className="absolute inset-0 bg-black/40 lg:hidden" onClick={() => setOpen(false)} aria-hidden />
      <aside
        role="dialog"
        aria-label={t('cp.title')}
        className="absolute inset-x-0 bottom-0 top-10 lg:top-0 lg:inset-y-0 lg:right-0 lg:left-auto lg:w-[440px] bg-surface border-l border-line rounded-t-2xl lg:rounded-none shadow-2xl flex flex-col animate-fadein"
      >
        <header className="px-4 pt-4 pb-3 border-b border-line">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-8 w-8 rounded-xl bg-accent/15 text-accent flex items-center justify-center">
                <Sparkles size={16} />
              </span>
              <div>
                <h2 className="font-semibold leading-tight">{t('cp.title')}</h2>
                <SimulatedBadge className="mt-0.5" />
              </div>
            </div>
            <div className="flex items-center">
              {activeId && messages.length > 0 && (
                <IconButton label={t('cp.clear')} onClick={() => clear(activeId)}>
                  <Trash2 size={16} />
                </IconButton>
              )}
              <IconButton label={t('a11y.close')} onClick={() => setOpen(false)}>
                <X size={18} />
              </IconButton>
            </div>
          </div>
          <p className="text-[11px] text-muted mt-2">{t('cp.subtitle')}</p>
          {data ? (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-elevated/60 px-3 py-2">
              <Car size={15} className="text-muted shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] uppercase tracking-wider text-muted">{t('cp.context')}</div>
                <div className="text-sm font-medium truncate">
                  {data.valuation.identity.make} {data.valuation.identity.model} {data.valuation.identity.modelYear} · {t(`country.${data.valuation.country}` as TranslationKey)}
                </div>
              </div>
              <DecisionBadge status={data.result.recommendation.status} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">{t('cp.noContext')}</p>
          )}
        </header>

        <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scrollbar-thin" aria-live="polite">
          {messages.length === 0 && ctx && (
            <div>
              <div className="label mb-2">{t('cp.suggested')}</div>
              <div className="flex flex-col gap-2">
                {suggestions.map((q) => (
                  <button key={q} onClick={() => ask(q)} className="text-left text-sm rounded-xl border border-line px-3 py-2 hover:bg-elevated transition">
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <MessageBubble
              key={m.id}
              m={m}
              onAsk={ask}
              onApply={() => applyOverrides(m)}
              onApplyComponent={canEditComponents ? () => applyComponent(m) : undefined}
            />
          ))}
          {busy && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className="h-2 w-2 rounded-full bg-accent animate-pulse" /> {t('cp.thinking')}
            </div>
          )}
        </div>

        <form
          className="p-3 border-t border-line flex gap-2 pb-[max(12px,env(safe-area-inset-bottom))]"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <input
            ref={inputRef}
            className="input h-11"
            placeholder={t('cp.placeholder')}
            aria-label={t('cp.placeholder')}
            value={text}
            disabled={!ctx}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="submit"
            disabled={!text.trim() || !ctx}
            aria-label={t('cp.send')}
            className="h-11 w-11 shrink-0 rounded-xl bg-accent text-onaccent flex items-center justify-center disabled:opacity-40"
          >
            <Send size={17} />
          </button>
        </form>
      </aside>
    </div>
  );
}

function MessageBubble({
  m,
  onAsk,
  onApply,
  onApplyComponent,
}: {
  m: CopilotMessage;
  onAsk: (q: string) => void;
  onApply: () => void;
  onApplyComponent?: () => void;
}) {
  const { t, fmt } = useI18n();
  if (m.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-accent text-onaccent px-3.5 py-2 text-sm">{m.text}</div>
      </div>
    );
  }
  const maxBar = Math.max(1, ...(m.bars ?? []).map((b) => Math.abs(b.value)));
  return (
    <div className="max-w-[94%] space-y-2">
      <div className="rounded-2xl rounded-bl-md bg-elevated/70 px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line">{m.text}</div>
      {m.metrics && m.metrics.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {m.metrics.map((x) => (
            <div key={x.labelKey} className="rounded-xl border border-line px-3 py-2">
              <div className="text-[10px] uppercase tracking-wider text-muted">{t(x.labelKey as TranslationKey)}</div>
              <div className="font-semibold tabular">{x.format === 'eur' ? fmt.eur(x.value) : x.format === 'pct' ? fmt.pct(x.value) : fmt.num(x.value)}</div>
              {x.delta !== undefined && Math.abs(x.delta) >= 1 && (
                <div className={clsx('text-[11px] tabular', x.delta < 0 ? 'text-neg' : 'text-accent')}>{fmt.signedEur(x.delta)}</div>
              )}
            </div>
          ))}
        </div>
      )}
      {m.bars && m.bars.length > 0 && (
        <div className="rounded-xl border border-line px-3 py-2 space-y-1.5">
          {m.bars.map((b) => (
            <div key={b.label} className="grid grid-cols-[96px_1fr_64px] items-center gap-2 text-[11px]">
              <span className="truncate text-muted">{b.label}</span>
              <div className="h-2 rounded-full bg-elevated overflow-hidden">
                <div className={clsx('h-full rounded-full', b.value < 0 ? 'bg-neg' : 'bg-accent')} style={{ width: `${(Math.abs(b.value) / maxBar) * 100}%` }} />
              </div>
              <span className="text-right tabular">{m.intent === 'confidence' ? `${b.value}%` : fmt.eur(b.value)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {m.applyOverrides && (
          <button onClick={onApply} className="inline-flex items-center gap-1.5 rounded-lg bg-accent/15 text-accent px-2.5 py-1.5 text-xs font-semibold hover:bg-accent/25">
            <Wand2 size={13} /> {t('cp.apply')}
          </button>
        )}
        {m.applyComponentChange && onApplyComponent && (
          <button onClick={onApplyComponent} className="inline-flex items-center gap-1.5 rounded-lg bg-warn/15 text-warn px-2.5 py-1.5 text-xs font-semibold hover:bg-warn/25">
            <Wand2 size={13} /> {t('cp.applyComponent')}
          </button>
        )}
      </div>
      {m.followUps && m.followUps.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {m.followUps.map((q) => (
            <button key={q} onClick={() => onAsk(q)}>
              <Badge tone="neutral" className="hover:text-fg cursor-pointer text-left">
                {q}
              </Badge>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
