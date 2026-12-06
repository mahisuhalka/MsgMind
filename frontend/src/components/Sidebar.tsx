import { CalendarClock, Inbox as InboxIcon, ShieldCheck, Users } from 'lucide-react';

export type View = 'workspace' | 'timeline' | 'team' | 'privacy';

export const views: { id: View; label: string; short: string; subtitle: string; icon: typeof InboxIcon }[] = [
  { id: 'workspace', label: 'Today', short: 'Today', subtitle: 'What needs you, and why', icon: InboxIcon },
  { id: 'timeline', label: 'Timeline', short: 'Timeline', subtitle: 'Every date from your messages', icon: CalendarClock },
  { id: 'team', label: 'Team & commitments', short: 'Team', subtitle: 'Who owes what, and what is blocked', icon: Users },
  { id: 'privacy', label: 'Privacy redactor', short: 'Privacy', subtitle: 'Remove sensitive details before sharing', icon: ShieldCheck },
];

interface Props {
  active: View;
  onChange: (v: View) => void;
  online: boolean;
  openActions: number;
}

export function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#2F4BD8" />
      <path d="M8 10h16M8 16h11M8 22h6" stroke="#FFE45C" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Sidebar({ active, onChange, online, openActions }: Props) {
  return (
    <>
      <aside className="on-night fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-night px-4 py-5 lg:flex">
        <div className="flex items-center gap-3 px-2">
          <Logo />
          <div>
            <div className="font-display text-xl font-bold leading-none text-white">MsgMind</div>
            <div className="mt-1 text-xs text-night-text">Smart message prioritizer</div>
          </div>
        </div>

        <nav className="mt-9 space-y-1" aria-label="Main">
          {views.map((v) => {
            const Icon = v.icon;
            const on = active === v.id;
            return (
              <button
                key={v.id}
                onClick={() => onChange(v.id)}
                aria-current={on ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  on ? 'bg-night-raised text-white' : 'text-night-text hover:bg-night-raised/60 hover:text-white'
                }`}
              >
                <Icon className={`h-[18px] w-[18px] ${on ? 'text-marker' : ''}`} />
                {v.label}
                {v.id === 'workspace' && openActions > 0 && (
                  <span className="ml-auto rounded-full bg-brand px-2 text-xs font-semibold leading-5 text-white">
                    {openActions}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto rounded-xl bg-night-raised p-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-marker'}`} />
            {online ? 'Backend connected' : 'Demo mode'}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-night-text">
            {online ? 'Showing live data from your server.' : 'Showing sample data. Start the backend to sync real messages.'}
          </p>
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white lg:hidden" aria-label="Main">
        {views.map((v) => {
          const Icon = v.icon;
          return (
            <button
              key={v.id}
              onClick={() => onChange(v.id)}
              aria-current={active === v.id ? 'page' : undefined}
              className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${active === v.id ? 'text-brand' : 'text-ink-muted'}`}
            >
              <Icon className="h-5 w-5" />
              {v.short}
            </button>
          );
        })}
      </nav>
    </>
  );
}
