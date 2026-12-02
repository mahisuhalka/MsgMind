import { AlertTriangle, CheckCircle2, CircleDot, Inbox as InboxIcon, Eye } from 'lucide-react';
import type { StatCount } from '@/types';

interface Props {
  stats: StatCount[];
  loading?: boolean;
  activeKey?: StatCount['key'] | null;
  onSelect?: (key: StatCount['key']) => void;
}

const config: Record<
  StatCount['key'],
  {
    icon: typeof AlertTriangle;
    text: string;
    bg: string;
    topBorder: string;
    ring: string;
    pulse?: string;
  }
> = {
  urgent: {
    icon: AlertTriangle,
    text: 'text-red-600',
    bg: 'bg-red-50',
    topBorder: 'border-t-red-500',
    ring: 'ring-2 ring-red-500/20 border-red-300',
    pulse: 'bg-red-500',
  },
  important: {
    icon: CircleDot,
    text: 'text-amber-600',
    bg: 'bg-amber-50',
    topBorder: 'border-t-amber-400',
    ring: 'ring-2 ring-amber-500/20 border-amber-300',
  },
  general: {
    icon: InboxIcon,
    text: 'text-slate-600',
    bg: 'bg-slate-100',
    topBorder: 'border-t-slate-400',
    ring: 'ring-2 ring-slate-400/20 border-slate-300',
  },
  pending: {
    icon: CheckCircle2,
    text: 'text-sky-600',
    bg: 'bg-sky-50',
    topBorder: 'border-t-sky-500',
    ring: 'ring-2 ring-sky-500/20 border-sky-300',
  },
  review: {
    icon: Eye,
    text: 'text-violet-600',
    bg: 'bg-violet-50',
    topBorder: 'border-t-violet-500',
    ring: 'ring-2 ring-violet-500/20 border-violet-300',
    pulse: 'bg-violet-500',
  },
};

export function StatsRow({ stats, loading, activeKey, onSelect }: Props) {
  return (
    <div
      className={`mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 transition-opacity ${
        loading ? 'opacity-50' : ''
      }`}
    >
      {stats.map((s) => {
        const c = config[s.key];
        const Icon = c.icon;
        const isActive = activeKey === s.key;
        const clickable = Boolean(onSelect);

        return (
          <button
            key={s.key}
            type="button"
            onClick={() => onSelect?.(s.key)}
            disabled={!clickable}
            className={`group text-left rounded-xl border border-t-2 ${c.topBorder} bg-white px-4 py-3.5 flex items-center gap-3.5 shadow-sm transition-all duration-150 ${
              clickable ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : 'cursor-default'
            } ${isActive ? c.ring : 'border-slate-200 hover:border-slate-300'}`}
          >
            <div
              className={`relative w-10 h-10 rounded-xl ${c.bg} ${c.text} flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105`}
            >
              <Icon className="w-[18px] h-[18px]" />
              {c.pulse && s.value > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full ${c.pulse} opacity-60`}
                  />
                  <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${c.pulse}`} />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums leading-none">
                {s.value}
              </div>
              <div className="text-xs font-medium text-slate-500 mt-1.5 truncate">{s.label}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
