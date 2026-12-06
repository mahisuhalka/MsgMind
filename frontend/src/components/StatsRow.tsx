import type { Priority, StatCount } from '@/types';

export type Filter = 'all' | Priority;

interface Props {
  stats: StatCount[];
  loading?: boolean;
  activeKey: Filter;
  onSelect: (key: Filter) => void;
}

const rows: { key: Priority; label: string; hint: string; bar: string }[] = [
  { key: 'urgent', label: 'Urgent', hint: 'Time-sensitive', bar: 'bg-urgent' },
  { key: 'important', label: 'Important', hint: 'Needs action', bar: 'bg-amber-400' },
  { key: 'general', label: 'General', hint: 'Safe to skim', bar: 'bg-slate-300' },
];

/** Signal vs noise: how much of the inbox actually needs the user. Rows filter the inbox. */
export function StatsRow({ stats, loading, activeKey, onSelect }: Props) {
  const value = (k: StatCount['key']) => stats.find((s) => s.key === k)?.value ?? 0;
  const total = rows.reduce((n, r) => n + value(r.key), 0);
  const signal = value('urgent') + value('important');

  return (
    <section className={`surface p-6 transition-opacity ${loading ? 'opacity-50' : ''}`} aria-label="Inbox breakdown">
      <h2 className="text-lg font-bold leading-snug">
        {signal} of {total} messages need your attention
      </h2>

      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        {rows.map((r) => (
          <div key={r.key} className={`${r.bar} transition-all duration-500`} style={{ width: `${total ? (value(r.key) / total) * 100 : 0}%` }} />
        ))}
      </div>

      <div className="mt-3 space-y-0.5">
        {rows.map((r) => (
          <button
            key={r.key}
            onClick={() => onSelect(activeKey === r.key ? 'all' : r.key)}
            aria-pressed={activeKey === r.key}
            className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${activeKey === r.key ? 'bg-brand-tint' : 'hover:bg-canvas'}`}
          >
            <span className={`h-2.5 w-2.5 rounded-full ${r.bar}`} />
            <span className="text-sm font-semibold">{r.label}</span>
            <span className="hidden text-xs text-ink-muted sm:inline">{r.hint}</span>
            <span className="ml-auto font-display text-xl font-bold tabular-nums">{value(r.key)}</span>
          </button>
        ))}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-4">
        {[
          { label: 'Pending actions', v: value('pending') },
          { label: 'Needs review', v: value('review') },
        ].map((x) => (
          <div key={x.label} className="flex items-baseline gap-2 px-2.5">
            <dd className="font-display text-2xl font-bold tabular-nums">{x.v}</dd>
            <dt className="text-xs text-ink-muted">{x.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
