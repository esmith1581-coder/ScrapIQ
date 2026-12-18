import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import clsx from 'clsx';
import { X, Info, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { useUI } from '../../store/ui';
import { useI18n } from '../../i18n/useI18n';

/* ------------------------------- Button ------------------------------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg';

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; icon?: ReactNode }>(
  function Button({ variant = 'secondary', size = 'md', icon, className, children, type = 'button', ...rest }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        className={clsx(
          'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition select-none whitespace-nowrap disabled:opacity-45 disabled:pointer-events-none active:scale-[.98]',
          size === 'sm' && 'h-8 px-3 text-xs',
          size === 'md' && 'h-10 px-4 text-sm',
          size === 'lg' && 'h-12 px-5 text-[15px]',
          variant === 'primary' && 'bg-accent text-onaccent hover:brightness-110 shadow-sm shadow-accent/20',
          variant === 'secondary' && 'bg-elevated text-fg hover:bg-line/70',
          variant === 'outline' && 'border border-line text-fg hover:bg-elevated',
          variant === 'ghost' && 'text-muted hover:text-fg hover:bg-elevated',
          variant === 'danger' && 'bg-neg text-white hover:brightness-110',
          className,
        )}
        {...rest}
      >
        {icon}
        {children}
      </button>
    );
  },
);

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={clsx('inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:text-fg hover:bg-elevated transition', className)}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ------------------------------- Layout bits ------------------------------- */

export function Card({ className, children, as: As = 'section', ...rest }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' } & React.HTMLAttributes<HTMLElement>) {
  return (
    <As className={clsx('card', className)} {...rest}>
      {children}
    </As>
  );
}

export function SectionTitle({ title, action, sub, icon }: { title: string; action?: ReactNode; sub?: string; icon?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-3">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight flex items-center gap-2">
          {icon}
          {title}
        </h2>
        {sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="text-sm text-muted mt-1">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export type Tone = 'accent' | 'info' | 'warn' | 'neg' | 'neutral';
export function Badge({ tone = 'neutral', children, icon, className }: { tone?: Tone; children: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <span
      className={clsx(
        'chip',
        tone === 'accent' && 'bg-accent/15 text-accent',
        tone === 'info' && 'bg-accent2/15 text-accent2',
        tone === 'warn' && 'bg-warn/15 text-warn',
        tone === 'neg' && 'bg-neg/15 text-neg',
        tone === 'neutral' && 'bg-elevated text-muted',
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function SimulatedBadge({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <Badge tone="info" className={className}>
      <span className="h-1.5 w-1.5 rounded-full bg-accent2" aria-hidden />
      {t('common.simulated')}
    </Badge>
  );
}

export function EmptyState({ icon, text, action }: { icon?: ReactNode; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 gap-3 text-muted">
      {icon && <div className="h-12 w-12 rounded-2xl bg-elevated flex items-center justify-center">{icon}</div>}
      <p className="text-sm max-w-xs">{text}</p>
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('skeleton', className)} aria-hidden />;
}

/* ------------------------------- Animated numbers ------------------------------- */

export function useAnimatedNumber(value: number, duration = 450): number {
  const [display, setDisplay] = useState(value);
  const from = useRef(value);
  const raf = useRef<number>();
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const b = Number.isFinite(value) ? value : 0;
    if (a === b) return;
    cancelAnimationFrame(raf.current!);
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      const v = a + (b - a) * e;
      setDisplay(v);
      from.current = v;
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current!);
  }, [value, duration]);
  return display;
}

export function AnimatedValue({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const v = useAnimatedNumber(value);
  return <span className={clsx('tabular', className)}>{format(v)}</span>;
}

export function Metric({
  label,
  value,
  format,
  sub,
  tone,
  hint,
  size = 'md',
}: {
  label: string;
  value: number;
  format: (n: number) => string;
  sub?: ReactNode;
  tone?: 'pos' | 'neg' | 'auto';
  hint?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const color = tone === 'auto' ? (value < 0 ? 'text-neg' : 'text-fg') : tone === 'neg' ? 'text-neg' : tone === 'pos' ? 'text-accent' : 'text-fg';
  return (
    <div className="min-w-0">
      <div className="label flex items-center gap-1">
        <span className="truncate">{label}</span>
        {hint && <Hint text={hint} />}
      </div>
      <div className={clsx('font-semibold tracking-tight mt-1', color, size === 'lg' ? 'text-3xl sm:text-4xl' : size === 'md' ? 'text-xl' : 'text-base')}>
        <AnimatedValue value={value} format={format} />
      </div>
      {sub && <div className="text-xs text-muted mt-0.5">{sub}</div>}
    </div>
  );
}

export function Hint({ text }: { text: string }) {
  const id = useId();
  return (
    <span className="relative inline-flex group">
      <button type="button" aria-describedby={id} aria-label={text} className="text-muted/80 hover:text-fg focus:text-fg">
        <Info size={12} />
      </button>
      <span
        role="tooltip"
        id={id}
        className="pointer-events-none absolute left-1/2 top-full z-50 mt-1.5 hidden w-56 max-w-[70vw] -translate-x-1/2 rounded-lg bg-fg px-2.5 py-1.5 text-[11px] normal-case tracking-normal font-normal leading-snug text-bg shadow-lg group-hover:block group-focus-within:block"
      >
        {text}
      </span>
    </span>
  );
}

/* ------------------------------- Tabs ------------------------------- */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = 'md',
  ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={clsx('inline-flex rounded-xl bg-elevated p-1 gap-1 max-w-full overflow-x-auto no-scrollbar', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'rounded-lg font-medium transition whitespace-nowrap',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
            value === o.value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------- Form fields ------------------------------- */

export function Field({ label, children, error, hint, htmlFor }: { label: string; children: ReactNode; error?: string | null; hint?: string; htmlFor?: string }) {
  return (
    <div className="space-y-1.5 min-w-0">
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted flex items-center gap-1">
        {label}
        {hint && <Hint text={hint} />}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-neg">
          {error}
        </p>
      )}
    </div>
  );
}

/** Number input that validates on blur and only commits valid values. */
export function NumberInput({
  value,
  onCommit,
  min,
  max,
  step = 1,
  id,
  suffix,
  ariaLabel,
  className,
  disabled,
}: {
  value: number;
  onCommit: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  id?: string;
  suffix?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const [text, setText] = useState(String(round(value)));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setText(String(round(value))), [value]);
  const commit = () => {
    const n = parseFloat(text.replace(',', '.'));
    if (!Number.isFinite(n) || (min !== undefined && n < min) || (max !== undefined && n > max)) {
      setError(t('set.invalid', { min: min ?? '−∞', max: max ?? '∞' }));
      return;
    }
    setError(null);
    if (n !== value) onCommit(n);
  };
  return (
    <div className={className}>
      <div className="relative">
        <input
          id={id}
          aria-label={ariaLabel}
          aria-invalid={!!error}
          inputMode="decimal"
          className={clsx('input tabular', suffix && 'pr-10', error && 'input-invalid')}
          value={text}
          step={step}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted pointer-events-none">{suffix}</span>}
      </div>
      {error && (
        <p role="alert" className="text-xs text-neg mt-1">
          {error}
        </p>
      )}
    </div>
  );
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export function Select<T extends string>({
  value,
  onChange,
  options,
  id,
  ariaLabel,
  className,
  disabled,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  id?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      disabled={disabled}
      className={clsx('input appearance-none pr-8 bg-no-repeat', className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394A3B8' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        backgroundPosition: 'right 10px center',
      }}
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (b: boolean) => void; label: string; id?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx('relative h-6 w-11 rounded-full transition shrink-0', checked ? 'bg-accent' : 'bg-line')}
    >
      <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  );
}

/* ------------------------------- Dialog ------------------------------- */

export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () =>
      Array.from(el?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter(
        (x) => !x.hasAttribute('disabled'),
      );
    setTimeout(() => (focusables()[1] ?? focusables()[0])?.focus(), 10);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const f = focusables();
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center no-print">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] animate-fadein" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={clsx(
          'relative w-full bg-surface border border-line rounded-t-2xl sm:rounded-2xl shadow-2xl animate-fadein max-h-[92vh] flex flex-col',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-md',
        )}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="font-semibold">{title}</h2>
          <IconButton label={t('a11y.close')} onClick={onClose} className="-mr-2">
            <X size={18} />
          </IconButton>
        </div>
        <div className="px-5 pb-4 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-line flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmHost() {
  const { t } = useI18n();
  const confirm = useUI((s) => s.confirm);
  const close = useUI((s) => s.closeConfirm);
  return (
    <Dialog
      open={!!confirm}
      onClose={close}
      title={confirm?.title ?? ''}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button
            variant={confirm?.danger ? 'danger' : 'primary'}
            onClick={() => {
              confirm?.onConfirm();
              close();
            }}
          >
            {confirm?.confirmLabel ?? t('common.confirm')}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted">{confirm?.text}</p>
    </Dialog>
  );
}

export function Toaster() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismiss);
  const { t } = useI18n();
  return (
    <div aria-live="polite" className="fixed z-[80] top-3 inset-x-3 sm:inset-x-auto sm:right-4 sm:top-4 flex flex-col gap-2 sm:w-96 no-print">
      {toasts.map((x) => (
        <div key={x.id} className="card shadow-xl px-4 py-3 flex items-start gap-3 animate-fadein">
          {x.tone === 'success' && <CheckCircle2 size={18} className="text-accent shrink-0 mt-0.5" />}
          {x.tone === 'info' && <Info size={18} className="text-accent2 shrink-0 mt-0.5" />}
          {x.tone === 'warning' && <AlertTriangle size={18} className="text-warn shrink-0 mt-0.5" />}
          {x.tone === 'error' && <XCircle size={18} className="text-neg shrink-0 mt-0.5" />}
          <p className="text-sm flex-1">{x.text}</p>
          <button onClick={() => dismiss(x.id)} className="text-muted hover:text-fg" aria-label={t('a11y.close')}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ProgressBar({ value, tone = 'accent', label }: { value: number; tone?: 'accent' | 'warn' | 'neg' | 'info'; label?: string }) {
  return (
    <div className="h-1.5 rounded-full bg-elevated overflow-hidden" role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div
        className={clsx(
          'h-full rounded-full transition-all duration-500',
          tone === 'accent' && 'bg-accent',
          tone === 'warn' && 'bg-warn',
          tone === 'neg' && 'bg-neg',
          tone === 'info' && 'bg-accent2',
        )}
        style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
      />
    </div>
  );
}
