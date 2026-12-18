export const chartColors = {
  accent: 'rgb(var(--c-accent))',
  accent2: 'rgb(var(--c-accent2))',
  warn: 'rgb(var(--c-warn))',
  neg: 'rgb(var(--c-neg))',
  muted: 'rgb(var(--c-muted))',
  line: 'rgb(var(--c-line))',
  fg: 'rgb(var(--c-fg))',
  surface: 'rgb(var(--c-surface))',
};

export const tooltipStyle = {
  contentStyle: {
    background: 'rgb(var(--c-surface))',
    border: '1px solid rgb(var(--c-line))',
    borderRadius: 12,
    fontSize: 12,
    color: 'rgb(var(--c-fg))',
    boxShadow: '0 10px 30px rgb(0 0 0 / .25)',
  },
  labelStyle: { color: 'rgb(var(--c-muted))', fontSize: 11 },
  itemStyle: { color: 'rgb(var(--c-fg))' },
  cursor: { fill: 'rgb(var(--c-elevated))', opacity: 0.6 },
};

export const axisProps = {
  stroke: 'rgb(var(--c-muted))',
  tick: { fill: 'rgb(var(--c-muted))', fontSize: 11 },
  tickLine: false,
  axisLine: false,
};
