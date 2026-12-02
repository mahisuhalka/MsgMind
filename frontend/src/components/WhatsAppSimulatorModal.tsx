import { useState } from 'react';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import type { ActionCard, Message, Priority } from '@/types';

interface Props {
  onClose: () => void;
  onSendMessage: (msg: Omit<Message, 'id' | 'timestamp'>, actionCard?: Omit<ActionCard, 'id'>) => void;
}

interface ChatBubble {
  id: string;
  sender: string;
  text: string;
  time: string;
  priority: Priority;
}

const PRESET_SENDERS = [
  { name: 'Simran (Teammate)', threadId: 'WA-TEAM' },
  { name: 'Jagruthi (IEEE COMSOC)', threadId: 'WA-WOP' },
  { name: 'Arjun (Recruiter)', threadId: 'WA-HR' },
  { name: 'FlashSale Deals', threadId: 'WA-PROMO' },
];

const QUICK_PROMPTS = [
  {
    sender: 'Simran (Teammate)',
    threadId: 'WA-TEAM',
    text: 'Hey! Can you push the final MsgMind demo build by 6 PM today? Need it before the dry run.',
  },
  {
    sender: 'Jagruthi (IEEE COMSOC)',
    threadId: 'WA-WOP',
    text: 'Reminder: WOP 2026 project poster & abstract submission closes tomorrow at 5 PM.',
  },
  {
    sender: 'Arjun (Recruiter)',
    threadId: 'WA-HR',
    text: 'Can you confirm your availability for Monday or Wednesday for the backend interview?',
  },
  {
    sender: 'FlashSale Deals',
    threadId: 'WA-PROMO',
    text: 'URGENT!! Flat 80% OFF ends in 1 hour! Click now before stock runs out!!',
  },
];

function classifyWhatsAppText(sender: string, threadId: string, text: string): {
  msg: Omit<Message, 'id' | 'timestamp'>;
  card?: Omit<ActionCard, 'id'>;
} {
  const lower = text.toLowerCase();
  const isPromo =
    /(\d+%\s*off|sale|promo|discount|click now|hurry|limited time|deals)/i.test(lower) ||
    sender.toLowerCase().includes('deals');

  if (isPromo) {
    return {
      msg: {
        threadId,
        sender,
        channel: 'WhatsApp',
        text,
        priority: 'general',
        reasoning: 'WhatsApp promotional/marketing noise — filtered out of action items.',
      },
    };
  }

  const hasConflict =
    /\b(monday|tuesday|wednesday|thursday|friday)\b.*\bor\b.*\b(monday|tuesday|wednesday|thursday|friday)\b/i.test(lower) ||
    /actually wait|not sure which/i.test(lower);

  const isUrgent = /\b(today|asap|urgent|tonight|by \d+\s*(am|pm)|immediately|right now)\b/i.test(lower);
  const hasCommitment = /\b(submit|push|send|confirm|review|prepare|complete|share|call|meeting|interview|deadline|by )\b/i.test(lower);

  const priority: Priority = isUrgent ? 'urgent' : hasCommitment ? 'important' : 'general';

  // Extract a clean deadline snippet if present
  const deadlineMatch = text.match(/\b(today(?:\s+at\s+\d+\s*(?:am|pm))?|by\s+\d+\s*(?:am|pm)|tomorrow(?:\s+at\s+\d+\s*(?:am|pm))?|monday|tuesday|wednesday|thursday|friday)\b/i);
  const deadline = hasConflict
    ? 'Conflicting dates — review needed'
    : deadlineMatch
      ? deadlineMatch[0].replace(/^by\s+/i, '')
      : isUrgent
        ? 'Today'
        : 'Upcoming';

  if (!hasCommitment && !isUrgent) {
    return {
      msg: {
        threadId,
        sender,
        channel: 'WhatsApp',
        text,
        priority: 'general',
        reasoning: 'Conversational WhatsApp message; no concrete task or deadline detected.',
      },
    };
  }

  const shortTitle = text.length > 52 ? `${text.slice(0, 52).trim()}…` : text;

  return {
    msg: {
      threadId,
      sender,
      channel: 'WhatsApp',
      text,
      priority,
      reasoning: hasConflict
        ? 'WhatsApp commitment detected with ambiguous/conflicting timing — routed to Needs Review.'
        : isUrgent
          ? 'Time-sensitive commitment detected in WhatsApp message.'
          : 'Actionable commitment extracted from WhatsApp chat.',
    },
    card: {
      threadId,
      title: shortTitle,
      priority,
      deadline,
      status: hasConflict ? 'needs-review' : 'pending',
      evidence: {
        quote: text,
        source: `${sender} · WhatsApp`,
        timestamp: Date.now(),
      },
      history: [
        { timestamp: Date.now(), entry: `Extracted from WhatsApp message (${sender})` },
      ],
    },
  };
}

export function WhatsAppSimulatorModal({ onClose, onSendMessage }: Props) {
  const [selectedSender, setSelectedSender] = useState(PRESET_SENDERS[0]);
  const [draft, setDraft] = useState('');
  const [history, setHistory] = useState<ChatBubble[]>([]);

  function handleSend(textToSend = draft, senderObj = selectedSender) {
    const clean = textToSend.trim();
    if (!clean) return;

    const { msg, card } = classifyWhatsAppText(senderObj.name, senderObj.threadId, clean);
    onSendMessage(msg, card);

    setHistory((prev) => [
      ...prev,
      {
        id: `wa-${Date.now()}`,
        sender: senderObj.name,
        text: clean,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        priority: msg.priority,
      },
    ]);
    setDraft('');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-[fadeUp_0.2s_ease-out]">
        {/* WhatsApp-style header */}
        <div className="bg-emerald-700 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold">WhatsApp Live Simulator</div>
              <div className="text-[11px] text-emerald-100">Messages sync directly to MsgMind Inbox & Action Center</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-100 hover:bg-emerald-600 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sender selector */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[11px] font-medium text-slate-500 shrink-0 mr-1">From:</span>
          {PRESET_SENDERS.map((s) => (
            <button
              key={s.name}
              onClick={() => setSelectedSender(s)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedSender.name === s.name
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>

        {/* Chat feed */}
        <div className="h-60 overflow-y-auto p-4 space-y-2.5 bg-[#efeae2]">
          {history.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <p className="text-xs text-slate-600 bg-white/90 rounded-xl px-3.5 py-2.5 shadow-xs">
                Type a WhatsApp message below or tap a quick scenario to watch MsgMind classify priority and extract deadlines live.
              </p>
            </div>
          ) : (
            history.map((b) => (
              <div key={b.id} className="max-w-[85%] rounded-2xl rounded-tl-xs bg-white px-3.5 py-2.5 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-semibold text-emerald-700">{b.sender}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      b.priority === 'urgent'
                        ? 'bg-rose-100 text-rose-700'
                        : b.priority === 'important'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {b.priority}
                  </span>
                </div>
                <p className="text-sm text-slate-800 leading-snug">{b.text}</p>
                <div className="text-[10px] text-slate-400 text-right mt-1">{b.time}</div>
              </div>
            ))
          )}
        </div>

        {/* Quick 1-click scenarios */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200">
          <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 mb-1.5">
            <Sparkles className="w-3 h-3 text-emerald-600" />
            Quick Demo Messages (click to send):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.text}
                onClick={() => {
                  const senderMatch = PRESET_SENDERS.find((p) => p.name === q.sender) || selectedSender;
                  setSelectedSender(senderMatch);
                  handleSend(q.text, senderMatch);
                }}
                className="text-left text-[11px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/50 transition-colors truncate max-w-full"
              >
                <span className="font-semibold text-emerald-700">{q.sender.split(' ')[0]}:</span> {q.text}
              </button>
            ))}
          </div>
        </div>

        {/* Input box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message as ${selectedSender.name}...`}
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 transition-colors disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}