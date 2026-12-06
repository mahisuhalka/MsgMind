import { useState } from 'react';
import { CheckCheck, Send, X } from 'lucide-react';
import type { Message, Priority } from '@/types';
import { priorityBadgeClasses } from '@/lib/ui';
import { priorityLabel } from '@/data';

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

export interface ChatEntry {
  sender: string;
  text: string;
  priority: Priority;
  time: string;
}

interface Props {
  chatLog: ChatEntry[];
  onLog: (entry: ChatEntry) => void;
  onSend?: (msg: Omit<Message, 'id' | 'timestamp'>) => void;
  onClose: () => void;
}

export function WhatsAppPopover({ chatLog, onLog, onSend, onClose }: Props) {
  const [sender, setSender] = useState(sampleContacts[0]);
  const [text, setText] = useState('');

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const { priority, reasoning } = detectPriority(body);
    onSend?.({ threadId: `WA-${Date.now()}`, sender, channel: 'WhatsApp', text: body, priority, reasoning });
    onLog({ sender, text: body, priority, time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) });
    setText('');
  }

  return (
    <div className="surface fixed inset-x-3 top-[4.5rem] z-40 overflow-hidden shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
      <div className="flex items-center justify-between bg-[#075E54] px-4 py-3 text-white">
        <div>
          <div className="text-sm font-semibold">WhatsApp simulator</div>
          <div className="text-xs text-emerald-100">Messages sent here land in your inbox</div>
        </div>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto border-b border-line p-2.5">
        {sampleContacts.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setSender(c)}
            className={`chip shrink-0 py-1 ${sender === c ? 'bg-[#008069] text-white' : 'bg-canvas text-ink-soft'}`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="h-52 space-y-2 overflow-y-auto bg-[#EFEAE2] p-3">
        {chatLog.length === 0 && (
          <p className="pt-16 text-center text-xs text-ink-soft">Try “Send the report by 6 PM today”.</p>
        )}
        {chatLog.map((m, i) => (
          <div key={i} className="ml-auto max-w-[85%] rounded-xl rounded-tr-sm bg-[#D9FDD3] px-3 py-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#00634F]">{m.sender}</span>
              <span className={`chip ${priorityBadgeClasses(m.priority)}`}>{priorityLabel(m.priority)}</span>
            </div>
            <p className="mt-1 text-sm leading-snug">{m.text}</p>
            <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-ink-muted">
              {m.time}
              <CheckCheck className="h-3.5 w-3.5 text-sky-500" />
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSend} className="flex items-center gap-2 p-2.5">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message as ${sender}`} aria-label="Message" className="field" />
        <button type="submit" disabled={!text.trim()} aria-label="Send message" className="btn shrink-0 bg-[#008069] text-white hover:bg-[#006d59]">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
