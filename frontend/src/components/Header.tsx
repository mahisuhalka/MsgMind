import { useState } from 'react';
import { ChevronDown, FlaskConical, MessageCircle, RefreshCw, Search, Upload } from 'lucide-react';
import type { Message } from '@/types';
import { Logo } from '@/components/Sidebar';
import { WhatsAppPopover, type ChatEntry } from '@/components/WhatsAppPopover';

export type SimulationKind = 'deadline' | 'conflict' | 'promo';

interface Props {
  title: string;
  subtitle: string;
  search?: string;
  onSearch?: (v: string) => void;
  onImport: () => void;
  onSimulate: (kind: SimulationKind) => void;
  onSyncGmail: () => void;
  onSendWhatsApp?: (msg: Omit<Message, 'id' | 'timestamp'>) => void;
  syncing: boolean;
  online: boolean;
}

const simulations: { label: string; hint: string; run: SimulationKind }[] = [
  { label: 'Deadline shifts', hint: 'Moves 5 PM to 7 PM on the same card', run: 'deadline' },
  { label: 'Conflicting dates', hint: 'Sends an unclear deadline to review', run: 'conflict' },
  { label: 'Fake-urgent promo', hint: 'Filtered out as noise', run: 'promo' },
];

export function Header(props: Props) {
  const [menu, setMenu] = useState<'none' | 'wa' | 'demo'>('none');
  const [chatLog, setChatLog] = useState<ChatEntry[]>([]);
  const toggle = (m: 'wa' | 'demo') => setMenu((cur) => (cur === m ? 'none' : m));

  return (
    <header className="relative z-20 border-b border-line bg-white lg:sticky lg:top-0">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <span className="lg:hidden"><Logo /></span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold leading-tight sm:text-2xl">{props.title}</h1>
            <p className="truncate text-xs text-ink-muted sm:text-sm">{props.subtitle}</p>
          </div>
        </div>

        <div className="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {props.onSearch && (
            <label className="relative order-last w-full sm:order-none sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <input
                type="search"
                value={props.search}
                onChange={(e) => props.onSearch?.(e.target.value)}
                placeholder="Search messages"
                aria-label="Search messages"
                className="field pl-9"
              />
            </label>
          )}

          <div className="sm:relative">
            <button onClick={() => toggle('demo')} aria-expanded={menu === 'demo'} aria-label="Demo scenarios" className="btn btn-secondary">
              <FlaskConical className="h-4 w-4" />
              <span className="hidden md:inline">Demo</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {menu === 'demo' && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenu('none')} />
                <div className="surface absolute inset-x-3 z-40 mt-2 p-1.5 shadow-2xl sm:inset-x-auto sm:right-0 sm:w-72">
                  {simulations.map((s) => (
                    <button
                      key={s.run}
                      onClick={() => {
                        props.onSimulate(s.run);
                        setMenu('none');
                      }}
                      className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-canvas"
                    >
                      <span className="block text-sm font-semibold">{s.label}</span>
                      <span className="block text-xs text-ink-muted">{s.hint}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="sm:relative">
            <button onClick={() => toggle('wa')} aria-expanded={menu === 'wa'} aria-label="WhatsApp simulator" className="btn btn-secondary">
              <MessageCircle className="h-4 w-4 text-[#008069]" />
              <span className="hidden md:inline">WhatsApp</span>
            </button>
            {menu === 'wa' && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenu('none')} />
                <WhatsAppPopover
                  chatLog={chatLog}
                  onLog={(e) => setChatLog((prev) => [...prev, e])}
                  onSend={props.onSendWhatsApp}
                  onClose={() => setMenu('none')}
                />
              </>
            )}
          </div>

          <button onClick={props.onImport} aria-label="Import JSON" className="btn btn-secondary">
            <Upload className="h-4 w-4" />
            <span className="hidden md:inline">Import</span>
          </button>

          <button onClick={props.onSyncGmail} disabled={props.syncing} className="btn btn-primary ml-auto sm:ml-0">
            <RefreshCw className={`h-4 w-4 ${props.syncing ? 'animate-spin' : ''}`} />
            {props.syncing ? 'Syncing…' : 'Sync Gmail'}
          </button>
        </div>
      </div>
    </header>
  );
}
