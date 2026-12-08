
import { useState } from 'react';
import {
  MessageCircle,
  Send,
  Sparkles,
  X,
  Smartphone,
  Clock3,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import type { ActionCard, Message, Priority } from '@/types';

interface Props {
  onClose: () => void;
  onSendMessage: (
    msg: Omit<Message, 'id' | 'timestamp'>,
    actionCard?: Omit<ActionCard, 'id'>
  ) => void;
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

function classifyWhatsAppText(
  sender: string,
  threadId: string,
  text: string
): {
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

  const isUrgent =
    /\b(today|asap|urgent|tonight|by \d+\s*(am|pm)|immediately|right now)\b/i.test(lower);

  const hasCommitment =
    /\b(submit|push|send|confirm|review|prepare|complete|share|call|meeting|interview|deadline|by )\b/i.test(lower);

  const priority: Priority = isUrgent
    ? 'urgent'
    : hasCommitment
      ? 'important'
      : 'general';

  const deadlineMatch = text.match(
    /\b(today(?:\s+at\s+\d+\s*(?:am|pm))?|by\s+\d+\s*(?:am|pm)|tomorrow(?:\s+at\s+\d+\s*(?:am|pm))?|monday|tuesday|wednesday|thursday|friday)\b/i
  );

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

  const shortTitle =
    text.length > 52 ? `${text.slice(0, 52).trim()}…` : text;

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
        {
          timestamp: Date.now(),
          entry: `Extracted from WhatsApp message (${sender})`,
        },
      ],
    },
  };
}

function priorityStyle(priority: Priority) {
  if (priority === 'urgent') {
    return 'border-[#f3dddd] bg-[#fff1f0] text-[#c36a66]';
  }

  if (priority === 'important') {
    return 'border-[#f0e6cf] bg-[#fff9ed] text-[#a98448]';
  }

  return 'border-[#e9e7ee] bg-[#f5f4f8] text-[#858397]';
}

export function WhatsAppSimulatorModal({
  onClose,
  onSendMessage,
}: Props) {
  const [selectedSender, setSelectedSender] = useState(PRESET_SENDERS[0]);
  const [draft, setDraft] = useState('');
  const [history, setHistory] = useState<ChatBubble[]>([]);

  function handleSend(textToSend = draft, senderObj = selectedSender) {
    const clean = textToSend.trim();
    if (!clean) return;

    const { msg, card } = classifyWhatsAppText(
      senderObj.name,
      senderObj.threadId,
      clean
    );

    onSendMessage(msg, card);

    setHistory((prev) => [
      ...prev,
      {
        id: `wa-${Date.now()}`,
        sender: senderObj.name,
        text: clean,
        time: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        priority: msg.priority,
      },
    ]);

    setDraft('');
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#171526]/40 p-3 backdrop-blur-[5px] sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-[0_24px_90px_rgba(31,25,57,0.20)] animate-[fadeUp_0.2s_ease-out]">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#efedf3] px-5 py-5 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-[#eaf6ef] text-[#319765]">
              <MessageCircle size={21} />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold tracking-tight text-[#29283a]">
                  WhatsApp Simulator
                </h3>
                <span className="rounded-full border border-[#dcefe3] bg-[#f0f8f3] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#34855d]">
                  LIVE DEMO
                </span>
              </div>

              <p className="mt-1 text-[11px] text-[#858397]">
                See how messages become actionable intelligence.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close simulator"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#eeedf2] text-[#77758a] transition hover:border-[#ddd8ec] hover:bg-[#f7f6fa] hover:text-[#353349]"
          >
            <X size={17} />
          </button>
        </div>

        {/* Connection status */}
        <div className="flex items-center justify-between gap-3 border-b border-[#efedf3] bg-[#faf9fc] px-5 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#55ad7b] shadow-[0_0_0_3px_rgba(85,173,123,0.12)]" />
            <span className="text-[11px] font-medium text-[#666478]">
              Connected to MsgMind
            </span>
          </div>

          <span className="text-[10px] text-[#9996a8]">
            Inbox + Action Center sync
          </span>
        </div>

        {/* Sender selector */}
        <div className="border-b border-[#efedf3] px-5 py-4 sm:px-6">
          <div className="mb-2.5 flex items-center gap-2">
            <Smartphone size={14} className="text-[#7565c9]" />
            <span className="text-[11px] font-semibold text-[#555368]">
              Choose message sender
            </span>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {PRESET_SENDERS.map((sender) => {
              const active = selectedSender.name === sender.name;

              return (
                <button
                  key={sender.name}
                  onClick={() => setSelectedSender(sender)}
                  className={`shrink-0 rounded-xl border px-3 py-2 text-[11px] font-medium transition ${
                    active
                      ? 'border-[#cfe6d8] bg-[#eff8f2] text-[#327b56]'
                      : 'border-[#eae8ef] bg-white text-[#777489] hover:border-[#d9d5e5] hover:bg-[#faf9fc]'
                  }`}
                >
                  {sender.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat area */}
        <div className="relative flex min-h-[220px] flex-1 flex-col overflow-y-auto bg-[#f8f7f4] px-4 py-4 sm:px-6">
          <div className="pointer-events-none absolute inset-0 opacity-[0.22] [background-image:radial-gradient(#d8d3ca_0.7px,transparent_0.7px)] [background-size:16px_16px]" />

          <div className="relative z-10 mb-4 flex justify-center">
            <span className="rounded-full border border-[#e9e5dd] bg-white/90 px-3 py-1 text-[10px] font-medium text-[#969184] shadow-sm">
              MsgMind WhatsApp demo
            </span>
          </div>

          {history.length === 0 ? (
            <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e8e5dc] bg-white text-[#8caa94] shadow-sm">
                <MessageCircle size={21} />
              </div>

              <p className="text-sm font-semibold text-[#454357]">
                Your conversation starts here
              </p>

              <p className="mt-1.5 max-w-xs text-[11px] leading-relaxed text-[#9290a2]">
                Send a message or try a demo scenario. MsgMind will classify
                its priority and extract actionable commitments.
              </p>
            </div>
          ) : (
            <div className="relative z-10 space-y-3">
              {history.map((bubble) => (
                <div
                  key={bubble.id}
                  className="ml-auto max-w-[90%] rounded-2xl rounded-tr-[5px] border border-[#e6e5df] bg-white px-3.5 py-3 shadow-[0_2px_6px_rgba(35,35,35,0.04)] sm:max-w-[82%]"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#39815d]">
                      {bubble.sender}
                    </span>

                    <span
                      className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${priorityStyle(
                        bubble.priority
                      )}`}
                    >
                      {bubble.priority}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-[#4c4a5c]">
                    {bubble.text}
                  </p>

                  <div className="mt-2 flex items-center justify-end gap-1.5">
                    <span className="text-[10px] text-[#aaa7b3]">
                      {bubble.time}
                    </span>
                    <CheckCircle2 size={12} className="text-[#7da98b]" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick scenarios */}
        <div className="border-t border-[#efedf3] bg-white px-5 py-4 sm:px-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#f0edfb] text-[#7565c9]">
                <Sparkles size={14} />
              </div>

              <div>
                <p className="text-xs font-semibold text-[#454357]">
                  Try a demo scenario
                </p>
                <p className="text-[10px] text-[#9996a8]">
                  One click to demonstrate AI classification
                </p>
              </div>
            </div>

            <Zap size={15} className="text-[#b6a5df]" />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {QUICK_PROMPTS.map((prompt, index) => {
              const scenarioStyles = [
                'border-[#e5e1f2] hover:bg-[#f8f6ff] hover:border-[#cfc5eb]',
                'border-[#eee6d6] hover:bg-[#fffbf3] hover:border-[#e6d5b4]',
                'border-[#dce8f1] hover:bg-[#f5faff] hover:border-[#c4d9eb]',
                'border-[#eee1e1] hover:bg-[#fff8f7] hover:border-[#e9cccc]',
              ];

              return (
                <button
                  key={prompt.text}
                  onClick={() => {
                    const senderMatch =
                      PRESET_SENDERS.find((s) => s.name === prompt.sender) ||
                      selectedSender;

                    setSelectedSender(senderMatch);
                    handleSend(prompt.text, senderMatch);
                  }}
                  className={`group rounded-xl border bg-white p-3 text-left transition ${scenarioStyles[index]}`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-[#656177]">
                      {prompt.sender}
                    </span>

                    <span className="text-[10px] text-[#aaa7b6] transition group-hover:translate-x-0.5">
                      ↗
                    </span>
                  </div>

                  <p className="line-clamp-2 text-[10px] leading-relaxed text-[#858397]">
                    {prompt.text}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Message composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="border-t border-[#efedf3] bg-[#fcfbfd] px-4 py-4 sm:px-6"
        >
          <div className="flex items-center gap-2 rounded-xl border border-[#e8e6ee] bg-white p-2 transition focus-within:border-[#b9aceb] focus-within:ring-4 focus-within:ring-[#7565c9]/[0.07]">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message as ${selectedSender.name}...`}
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-xs text-[#39374b] outline-none placeholder:text-[#aaa7b6]"
            />

            <button
              type="submit"
              disabled={!draft.trim()}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#34865c] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_3px_10px_rgba(52,134,92,0.16)] transition hover:bg-[#28734c] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send size={13} />
              Send
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] text-[#9996a8]">
              <Clock3 size={11} />
              Messages sync instantly
            </span>

            <span className="text-[10px] text-[#aaa7b6]">
              Demo environment
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}