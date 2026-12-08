import { useState } from 'react';
import {
  BrainCircuit,
  CheckCheck,
  ChevronDown,
  MessageCircle,
  RefreshCw,
  Send,
  Upload,
  WifiOff,
  X,
  Sparkles,
} from 'lucide-react';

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

const simulations: { label: string; description: string; run: SimulationKind }[] = [
  {
    label: 'Deadline shift',
    description: '5 PM → 7 PM',
    run: 'deadline',
  },
  {
    label: 'Conflicting date',
    description: 'Detect contradictory information',
    run: 'conflict',
  },
  {
    label: 'Urgent promo noise',
    description: 'Filter unnecessary urgency',
    run: 'promo',
  },
];

const sampleContacts = [
  'Project Partner',
  'College Group',
  'HR / Recruiter',
];

function detectPriority(text: string): {
  priority: Priority;
  reasoning: string;
} {
  const lower = text.toLowerCase();

  if (
    /(urgent|asap|today|tonight|deadline|immediately|by \d+\s*(am|pm))/i.test(
      lower
    )
  ) {
    return {
      priority: 'urgent',
      reasoning:
        'Time-sensitive commitment or urgency detected in WhatsApp message.',
    };
  }

  if (
    /(submit|send|review|confirm|meeting|interview|call|share|push|report)/i.test(
      lower
    )
  ) {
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

export function Header({
  onImport,
  onSimulate,
  onSyncGmail,
  onSendWhatsApp,
  syncing,
  online,
}: Props) {
  const [open, setOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [sender, setSender] = useState(sampleContacts[0]);
  const [waText, setWaText] = useState('');

  const [chatLog, setChatLog] = useState<
    {
      sender: string;
      text: string;
      priority: Priority;
      time: string;
    }[]
  >([]);

  function handleWaSend(e: React.FormEvent) {
    e.preventDefault();

    const clean = waText.trim();
    if (!clean) return;

    const { priority, reasoning } = detectPriority(clean);

    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    setChatLog((prev) => [
      ...prev,
      {
        sender,
        text: clean,
        priority,
        time,
      },
    ]);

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

  const priorityStyles: Record<Priority, string> = {
    urgent: 'bg-rose-100 text-rose-700',
    important: 'bg-amber-100 text-amber-700',
    general: 'bg-stone-100 text-stone-600',
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#ecebf1] bg-white/85 backdrop-blur-2xl">
      <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">

        {/* BRAND */}

        <div className="flex shrink-0 items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-[15px] bg-[#7565c9] text-white shadow-[0_5px_15px_rgba(117,101,201,0.25)]">
            <BrainCircuit className="h-[21px] w-[21px]" strokeWidth={1.8} />

            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-[#8ed4b2]" />
          </div>

          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="font-['Manrope'] text-[19px] font-extrabold tracking-[-0.8px] text-[#282637]">
                MsgMind
              </span>

              <span className="rounded-md bg-[#f0edff] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#7565c9]">
                AI
              </span>
            </div>

            <p className="mt-0.5 text-[10px] font-medium tracking-[0.15px] text-[#92909e]">
              Intelligent communication workspace
            </p>
          </div>
        </div>

        {/* ACTIONS */}

        <div className="flex items-center gap-2 sm:gap-2.5">

          {/* CONNECTION STATUS */}

          {!online && (
            <div
              title="Could not reach the backend at 127.0.0.1:8000 — showing sample data"
              className="hidden items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-700 lg:flex"
            >
              <WifiOff className="h-3.5 w-3.5" />
              Demo mode
            </div>
          )}

          {/* GMAIL SYNC */}

          <button
            onClick={onSyncGmail}
            disabled={syncing}
            className="group flex items-center gap-2 rounded-xl border border-[#eae8f0] bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#484655] shadow-sm transition-all duration-200 hover:border-[#d8d1f2] hover:bg-[#faf9ff] hover:text-[#7565c9] disabled:cursor-wait disabled:opacity-60 sm:px-4"
          >
            <RefreshCw
              className={`h-4 w-4 text-[#7565c9] transition-transform ${
                syncing ? 'animate-spin' : 'group-hover:rotate-45'
              }`}
            />

            <span className="hidden sm:inline">
              {syncing ? 'Syncing...' : 'Sync Gmail'}
            </span>
          </button>

          {/* WHATSAPP SIMULATOR */}

          <div className="relative">
            <button
              onClick={() => {
                setWaOpen((w) => !w);
                setOpen(false);
              }}
              aria-expanded={waOpen}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[12px] font-semibold transition-all duration-200 sm:px-4 ${
                waOpen
                  ? 'bg-[#e9f6f0] text-[#238765]'
                  : 'border border-[#d9eee5] bg-[#f1faf5] text-[#258665] hover:bg-[#e7f5ed]'
              }`}
            >
              <MessageCircle className="h-4 w-4" />

              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            {waOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setWaOpen(false)}
                />

                <div className="absolute right-0 z-20 mt-3 w-[330px] overflow-hidden rounded-[22px] border border-[#e8e5ed] bg-white shadow-[0_20px_60px_rgba(35,31,58,0.17)] sm:w-[370px]">

                  {/* CHAT HEADER */}

                  <div className="flex items-center justify-between bg-[#f4f1fb] px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#7565c9] text-xs font-bold text-white">
                        {sender.slice(0, 2).toUpperCase()}
                      </div>

                      <div>
                        <p className="text-[13px] font-bold text-[#302d40]">
                          {sender}
                        </p>

                        <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium text-[#8c8999]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#56b58e]" />
                          WhatsApp simulator
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setWaOpen(false)}
                      className="rounded-lg p-2 text-[#92909e] transition-colors hover:bg-white hover:text-[#3a3748]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* CONTACT SELECTOR */}

                  <div className="flex gap-1.5 overflow-x-auto border-b border-[#efedf2] bg-white px-3 py-3">
                    {sampleContacts.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSender(c)}
                        className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition-all ${
                          sender === c
                            ? 'bg-[#7565c9] text-white shadow-sm'
                            : 'bg-[#f5f4f8] text-[#777483] hover:bg-[#eeecf5]'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>

                  {/* CHAT AREA */}

                  <div
                    className="h-[260px] space-y-3 overflow-y-auto p-4"
                    style={{
                      backgroundColor: '#f8f7f5',
                      backgroundImage:
                        'radial-gradient(#e5e1dc 0.7px, transparent 0.7px)',
                      backgroundSize: '18px 18px',
                    }}
                  >
                    <div className="mx-auto w-fit rounded-lg border border-[#e9e3d8] bg-[#fffaf0] px-3 py-1.5 text-center text-[9px] font-medium text-[#93866f] shadow-sm">
                      Messages sent here sync live to MsgMind Inbox
                    </div>

                    {chatLog
                      .filter((item) => item.sender === sender)
                      .map((item, idx) => (
                        <div
                          key={idx}
                          className="ml-auto max-w-[88%] rounded-2xl rounded-tr-md border border-[#e8e2fb] bg-[#efebff] px-3.5 py-2.5 shadow-sm"
                        >
                          <div className="mb-1.5 flex items-center justify-between gap-3">
                            <span className="text-[10px] font-bold text-[#7565c9]">
                              {item.sender}
                            </span>

                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide ${priorityStyles[item.priority]}`}
                            >
                              {item.priority}
                            </span>
                          </div>

                          <p className="break-words text-[12px] leading-relaxed text-[#393647]">
                            {item.text}
                          </p>

                          <div className="mt-1.5 flex items-center justify-end gap-1 text-[9px] text-[#9692a4]">
                            <span>{item.time}</span>
                            <CheckCheck className="h-3 w-3 text-[#7eaaac]" />
                          </div>
                        </div>
                      ))}
                  </div>

                  {/* MESSAGE INPUT */}

                  <form
                    onSubmit={handleWaSend}
                    className="flex items-center gap-2 border-t border-[#efedf2] bg-white p-3"
                  >
                    <input
                      type="text"
                      value={waText}
                      onChange={(e) => setWaText(e.target.value)}
                      placeholder={`Message ${sender}...`}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-[#eeecf2] bg-[#f8f7fa] px-3.5 text-[11px] text-[#343242] outline-none transition-all placeholder:text-[#aaa7b3] focus:border-[#b9adee] focus:bg-white focus:ring-2 focus:ring-[#7565c9]/10"
                    />

                    <button
                      type="submit"
                      disabled={!waText.trim()}
                      aria-label="Send WhatsApp message"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7565c9] text-white shadow-sm transition-all hover:bg-[#6555b7] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>

          {/* DEMO SIMULATOR */}

          <div className="relative">
            <button
              onClick={() => {
                setOpen((o) => !o);
                setWaOpen(false);
              }}
              aria-expanded={open}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[12px] font-semibold transition-all duration-200 sm:px-4 ${
                open
                  ? 'border-[#d8d1f2] bg-[#f3f0ff] text-[#7565c9]'
                  : 'border-[#eae8f0] bg-white text-[#5a5768] hover:border-[#d8d1f2] hover:bg-[#faf9ff]'
              }`}
            >
              <Sparkles className="h-4 w-4 text-[#9180d8]" />

              <span className="hidden md:inline">Try a demo</span>

              <ChevronDown
                className={`h-3.5 w-3.5 text-[#9692a4] transition-transform duration-200 ${
                  open ? 'rotate-180' : ''
                }`}
              />
            </button>

            {open && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setOpen(false)}
                />

                <div className="absolute right-0 z-20 mt-3 w-[290px] rounded-[20px] border border-[#eae8f0] bg-white p-2 shadow-[0_20px_60px_rgba(35,31,58,0.14)]">

                  <div className="px-3 pb-2 pt-2">
                    <p className="text-[12px] font-bold text-[#353244]">
                      Explore MsgMind
                    </p>

                    <p className="mt-0.5 text-[10px] text-[#9794a1]">
                      Try how the AI handles different situations.
                    </p>
                  </div>

                  <div className="my-1 h-px bg-[#f0eef3]" />

                  {simulations.map((s, index) => (
                    <button
                      key={s.run}
                      onClick={() => {
                        onSimulate(s.run);
                        setOpen(false);
                      }}
                      className="group flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[#f7f5ff]"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f0edff] text-[11px] font-bold text-[#7565c9] transition-colors group-hover:bg-[#e5dfff]">
                        0{index + 1}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-[#444151] group-hover:text-[#7565c9]">
                          {s.label}
                        </p>

                        <p className="mt-0.5 text-[10px] leading-relaxed text-[#9996a3]">
                          {s.description}
                        </p>
                      </div>

                      <ChevronDown className="mt-1 h-3.5 w-3.5 -rotate-90 text-[#b5b1c0] transition-transform group-hover:translate-x-0.5 group-hover:text-[#7565c9]" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* IMPORT JSON */}

          <button
            onClick={onImport}
            className="flex items-center gap-2 rounded-xl bg-[#7565c9] px-3.5 py-2.5 text-[12px] font-semibold text-white shadow-[0_4px_12px_rgba(117,101,201,0.2)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#6555b7] hover:shadow-[0_7px_16px_rgba(117,101,201,0.25)] active:translate-y-0 sm:px-4"
          >
            <Upload className="h-4 w-4" />

            <span className="hidden sm:inline">Import JSON</span>
          </button>

        </div>
      </div>

      {/* BOTTOM ACCENT LINE */}

      <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#dcd5fa] to-transparent opacity-70" />
    </header>
  );
}