import { useState } from 'react';
import { BrainCircuit, ChevronDown, RefreshCw, Upload, WifiOff } from 'lucide-react';

export type SimulationKind = 'deadline' | 'conflict' | 'promo';

interface Props {
  onImport: () => void;
  onSimulate: (kind: SimulationKind) => void;
  onSyncGmail: () => void;
  syncing: boolean;
  online: boolean;
}

const simulations: { label: string; run: SimulationKind }[] = [
  { label: 'Simulate Deadline Shift (5 PM → 7 PM)', run: 'deadline' },
  { label: 'Simulate Conflicting Date', run: 'conflict' },
  { label: 'Simulate Urgent Promo Noise', run: 'promo' },
];

export function Header({ onImport, onSimulate, onSyncGmail, syncing, online }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <div className="font-semibold tracking-tight">MsgMind</div>
            <div className="text-[11px] text-slate-500 -mt-0.5">Smart Message Prioritizer</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!online && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700"
              title="Could not reach the backend at 127.0.0.1:8000 — showing sample data"
            >
              <WifiOff className="w-3 h-3" />
              Offline / Demo Mode
            </span>
          )}

          <button
            onClick={onSyncGmail}
            disabled={syncing}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-500 transition-colors disabled:opacity-60 disabled:cursor-wait"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing…' : 'Sync Gmail'}
          </button>

          <div className="relative">
            <button
              onClick={() => setOpen((o) => !o)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="hidden md:inline">Demo Simulator</span>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
                <div className="absolute right-0 mt-2 w-72 z-20 rounded-xl border border-slate-200 bg-white shadow-lg p-1.5 animate-[fadeUp_0.15s_ease-out]">
                  {simulations.map((s) => (
                    <button
                      key={s.run}
                      onClick={() => {
                        onSimulate(s.run);
                        setOpen(false);
                      }}
                      className="w-full text-left rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            onClick={onImport}
            className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Import JSON
          </button>
        </div>
      </div>
    </header>
  );
}
