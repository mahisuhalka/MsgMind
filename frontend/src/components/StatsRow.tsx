import { AlertTriangle, CheckCircle2, CircleDot, Inbox as InboxIcon, Eye } from 'lucide-react';
import type { StatCount } from '@/types';

interface Props {
  stats: StatCount[];
  loading?: boolean;
}

const config: Record<StatCount['key'], { icon: typeof AlertTriangle; text: string; bg: string }> = {
  urgent: { icon: AlertTriangle, text: 'text-red-600', bg: 'bg-red-50' },
  important: { icon: CircleDot, text: 'text-amber-600', bg: 'bg-amber-50' },
  general: { icon: InboxIcon, text: 'text-slate-500', bg: 'bg-slate-100' },
  pending: { icon: CheckCircle2, text: 'text-sky-600', bg: 'bg-sky-50' },
  review: { icon: Eye, text: 'text-violet-600', bg: 'bg-violet-50' },
};

export function StatsRow({ stats, loading }: Props) {
  return (
    <div className={`mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 transition-opacity ${loading ? 'opacity-50' : ''}`}>
      {stats.map((s) => {
        const c = config[s.key];
        const Icon = c.icon;
        return (
          <div
            key={s.key}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 flex items-center gap-3 shadow-sm transition-shadow hover:shadow"
          >
            <div className={`w-9 h-9 rounded-lg ${c.bg} ${c.text} flex items-center justify-center shrink-0`}>
              <Icon className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-semibold tabular-nums leading-none">{s.value}</div>
              <div className="text-xs text-slate-500 mt-1 truncate">{s.label}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
