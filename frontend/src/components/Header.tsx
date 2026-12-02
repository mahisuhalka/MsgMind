import { useState } from 'react';
import { BrainCircuit, CheckCheck, ChevronDown, MessageCircle, RefreshCw, Send, Upload, WifiOff, X } from 'lucide-react';
import type { Message, Priority } from '@/types';

export type SimulationKind = 'deadline' | 'conflict' | 'promo';

interface Props {
  onImport: () => void;
  onSimulate: (kind: SimulationKind) => void;
  onSyncGmail: () => void;
  onSendWhatsApp?: (msg: Omit<Message, 'id' | 'timestamp'>) => void;
  syncing: boolean;
  online: boolean;
}

const simulations: { label: string; run: SimulationKind }[] = [
  { label: 'Simulate Deadline Shift (5 PM → 7 PM)', run: 'deadline' },
  { label: 'Simulate Conflicting Date', run: 'conflict' },
  { label: 'Simulate Urgent Promo Noise', run: 'promo' },
];

const sampleContacts = ['Project Partner', 'College Group', 'HR / Recruiter'];

function detectPriority(text: string): { priority: Priority; reasoning: string } {
  const lower = text.toLowerCase();
  if (/(urgent|asap|today|tonight|deadline|immediately|by \d+\s*(am|pm))/i.test(lower)) {
    return {
      priority: 'urgent',
      reasoning: 'Time-sensitive commitment or urgency detected in WhatsApp message.',
    };
  }
  if (/(submit|send|review|confirm|meeting|interview|call|share|push|report)/i.test(lower)) {
    return {
      priority: 'important',
      reasoning: 'Actionable request detected in WhatsApp message.',
    };
  }
  return {
    priority: 'general',
    reasoning: 'General WhatsApp update with no immediate commitment.',
  };
}

export function Header({ onImport, onSimulate, onSyncGmail, onSendWhatsApp, syncing, online }: Props) {
  const [open, setOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [sender, setSender] = useState(sampleContacts[0]);
  const [waText, setWaText] = useState('');
  const [chatLog, setChatLog] = useState<{ sender: string; text: string; priority: Priority; time: string }[]>([]);

  function handleWaSend(e: React.FormEvent) {
    e.preventDefault();
    const clean = waText.trim();
    if (!clean) return;

    const { priority, reasoning } = detectPriority(clean);
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChatLog((prev) => [...prev, { sender, text: clean, priority, time }]);

    onSendWhatsApp?.({
      threadId: `WA-${sender.replace(/\W+/g, '').toUpperCase()}`,
      sender,
      channel: 'WhatsApp',
      text: clean,
      priority,
      reasoning,
    });

    setWaText('');
  }

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-stone-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#064E3B] text-white flex items-center justify-center">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <div className="font-semibold tracking-tight text-zinc-900">MsgMind</div>
            <div className="text-[11px] text-stone-500 -mt-0.5">Smart Message Prioritizer</div>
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
            className="flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-zinc-800 transition-colors disabled:opacity-60 disabled:cursor-wait"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing…' : 'Sync Gmail'}
          </button>

          <div className="relative">
            <button
              onClick={() => {
                setWaOpen((w) => !w);
                setOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#008069] px-3 py-2 text-sm font-medium text-white hover:bg-[#006d59] transition-colors shadow-xs"
            >
              <MessageCircle className="w-4 h-4 fill-white/20" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            {waOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setWaOpen(false)} />
                <div className="absolute right-0 mt-2 w-80 sm:w-96 z-20 rounded-2xl border border-stone-200 bg-[#EFEAE2] shadow-2xl overflow-hidden animate-[fadeUp_0.15s_ease-out]">
                  <div className="bg-[#075E54] text-white px-3.5 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#128C7E] flex items-center justify-center text-xs font-bold">
                        {sender.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="leading-tight">
                        <div className="text-xs font-semibold flex items-center gap-1.5">
                          {sender}
                          <span className="rounded bg-white/15 px-1.5 py-0.2 text-[9px] font-medium">WhatsApp</span>
                        </div>
                        <div className="text-[10px] text-emerald-200">online</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setWaOpen(false)}
                      className="rounded-full p-1 text-emerald-100 hover:bg-white/10 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="px-3 py-2 bg-[#F0F2F5] border-b border-stone-200/80 flex gap-1.5 overflow-x-auto">
                    {sampleContacts.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSender(c)}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          sender === c
                            ? 'bg-[#008069] text-white shadow-xs'
                            : 'bg-white text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>

                  <div
                    className="h-52 overflow-y-auto p-3 space-y-2.5"
                    style={{
                      backgroundColor: '#EFEAE2',
                      backgroundImage:
                        'radial-gradient(#d4cdc3 0.75px, transparent 0.75px), radial-gradient(#d4cdc3 0.75px, #EFEAE2 0.75px)',
                      backgroundSize: '20px 20px',
                      backgroundPosition: '0 0, 10px 10px',
                    }}
                  >
                    <div className="mx-auto w-fit rounded-lg bg-[#FFEECD] px-2.5 py-1 text-[10px] text-stone-700 shadow-2xs text-center">
                      Messages sent here sync live to MsgMind Inbox
                    </div>

                    {chatLog.map((item, idx) => (
                      <div
                        key={idx}
                        className="ml-auto max-w-[85%] rounded-xl rounded-tr-none bg-[#D9FDD3] px-3 py-2 shadow-xs text-zinc-900"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] mb-0.5">
                          <span className="font-semibold text-[#008069]">{item.sender}</span>
                          <span
                            className={`rounded px-1.5 py-0.2 text-[9px] font-semibold uppercase ${
                              item.priority === 'urgent'
                                ? 'bg-red-100 text-red-700'
                                : item.priority === 'important'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-black/5 text-stone-600'
                            }`}
                          >
                            {item.priority}
                          </span>
                        </div>
                        <p className="text-xs leading-snug">{item.text}</p>
                        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-stone-500">
                          <span>{item.time}</span>
                          <CheckCheck className="w-3.5 h-3.5 text-[#53BDEB]" />
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleWaSend} className="p-2 bg-[#F0F2F5] flex items-center gap-2">
                    <input
                      type="text"
                      value={waText}
                      onChange={(e) => setWaText(e.target.value)}
                      placeholder={`Type a message as ${sender}...`}
                      className="flex-1 rounded-full bg-white px-3.5 py-2 text-xs text-zinc-800 placeholder:text-stone-400 focus:outline-none shadow-2xs"
                    />
                    <button
                      type="submit"
                      disabled={!waText.trim()}
                      aria-label="Send WhatsApp message"
                      className="w-9 h-9 rounded-full bg-[#00A884] text-white flex items-center justify-center hover:bg-[#008f6f] transition-colors disabled:opacity-40 shrink-0 shadow-xs"
                    >
                      <Send className="w-4 h-4 translate-x-[-1px]" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => {
                setOpen((o) => !o);
                setWaOpen(false);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 hover:border-stone-300 transition-colors"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="hidden md:inline">Demo Simulator</span>
              <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
                <div className="absolute right-0 mt-2 w-72 z-20 rounded-xl border border-stone-200 bg-white shadow-lg p-1.5 animate-[fadeUp_0.15s_ease-out]">
                  {simulations.map((s) => (
                    <button
                      key={s.run}
                      onClick={() => {
                        onSimulate(s.run);
                        setOpen(false);
                      }}
                      className="w-full text-left rounded-lg px-3 py-2.5 text-sm text-stone-700 hover:bg-stone-100 transition-colors"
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