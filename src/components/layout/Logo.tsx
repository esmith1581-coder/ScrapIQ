import clsx from 'clsx';

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-elevated" />
      <path d="M14 40 L26 24 L34 34 L42 22 L50 30" fill="none" stroke="rgb(var(--c-accent))" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50" cy="30" r="4" fill="rgb(var(--c-accent2))" />
      <path d="M14 48 H50" stroke="rgb(var(--c-accent))" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={compact ? 28 : 34} />
      <span className="leading-none">
        <span className="block text-[17px] font-semibold tracking-tight">
          Scrap<span className="text-accent">IQ</span>
        </span>
      </span>
    </span>
  );
}
