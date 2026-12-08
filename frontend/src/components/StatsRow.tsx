import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Inbox as InboxIcon,
  Eye,
  ArrowUpRight,
} from 'lucide-react';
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
    accent: string;
    iconBg: string;
    indicator: string;
  }
> = {
  urgent: {
    icon: AlertTriangle,
    accent: 'text-rose-600',
    iconBg: 'bg-rose-50',
    indicator: 'bg-rose-500',
  },
  important: {
    icon: CircleDot,
    accent: 'text-amber-600',
    iconBg: 'bg-amber-50',
    indicator: 'bg-amber-500',
  },
  general: {
    icon: InboxIcon,
    accent: 'text-slate-600',
    iconBg: 'bg-slate-100',
    indicator: 'bg-slate-400',
  },
  pending: {
    icon: CheckCircle2,
    accent: 'text-sky-600',
    iconBg: 'bg-sky-50',
    indicator: 'bg-sky-500',
  },
  review: {
    icon: Eye,
    accent: 'text-violet-600',
    iconBg: 'bg-violet-50',
    indicator: 'bg-violet-500',
  },
};

export function StatsRow({ stats, loading, activeKey, onSelect }: Props) {
  const clickable = Boolean(onSelect);

  return (
    <div
      className={`mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 transition-opacity duration-300 ${
        loading ? 'opacity-50 pointer-events-none' : ''
      }`}
    >
      {stats.map((stat) => {
        const item = config[stat.key];
        const Icon = item.icon;
        const isActive = activeKey === stat.key;

        return (
          <button
            key={stat.key}
            type="button"
            onClick={() => onSelect?.(stat.key)}
            disabled={!clickable}
            aria-pressed={clickable ? isActive : undefined}
            className={`
              group relative overflow-hidden text-left
              rounded-2xl border p-4
              transition-all duration-200 ease-out
              ${
                isActive
                  ? 'border-[#b9adef] bg-[#faf9ff] shadow-[0_0_0_3px_rgba(117,101,201,0.09)]'
                  : 'border-[#eae9ef] bg-white hover:border-[#d8d3ed] hover:shadow-[0_8px_24px_rgba(35,29,70,0.06)]'
              }
              ${
                clickable
                  ? 'cursor-pointer hover:-translate-y-0.5'
                  : 'cursor-default'
              }
            `}
          >
            {/* Subtle active indicator */}
            {isActive && (
              <span className="absolute left-0 top-4 bottom-4 w-[3px] rounded-r-full bg-[#7565c9]" />
            )}

            <div className="flex items-start justify-between gap-2">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.iconBg} ${item.accent} transition-transform duration-200 group-hover:scale-105`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
              </div>

              {clickable && (
                <ArrowUpRight
                  className={`h-4 w-4 transition-all duration-200 ${
                    isActive
                      ? 'text-[#7565c9] opacity-100'
                      : 'text-slate-300 opacity-0 -translate-x-1 translate-y-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0'
                  }`}
                />
              )}
            </div>

            <div className="mt-5 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[27px] leading-none font-semibold tracking-tight text-[#252431] tabular-nums">
                  {stat.value}
                </div>

                <div className="mt-2 truncate text-[12px] font-medium tracking-wide text-[#898794]">
                  {stat.label}
                </div>
              </div>

              {stat.value > 0 && (
                <span
                  className={`mb-1 h-1.5 w-1.5 shrink-0 rounded-full ${item.indicator}`}
                />
              )}
            </div>

            <div
              className={`absolute bottom-0 left-0 h-[2px] w-full origin-left transition-transform duration-300 ${
                isActive
                  ? 'scale-x-100 bg-[#7565c9]'
                  : 'scale-x-0 bg-[#d8d0f5] group-hover:scale-x-100'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}