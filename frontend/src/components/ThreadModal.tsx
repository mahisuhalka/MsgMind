import { X } from 'lucide-react';
import type { Message } from '@/types';
import { channelClasses, channelIconName, formatDateTime, priorityBadgeClasses } from '@/lib/ui';
import { priorityLabel } from '@/data';
import { Mail, Hash, MessageCircle } from 'lucide-react';

interface Props {
  threadId: string;
  messages: Message[];
  onClose: () => void;
}

export function ThreadModal({ threadId, messages, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 animate-[fadeUp_0.2s_ease-out] max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Thread {threadId}</h3>
            <p className="text-xs text-slate-400">{messages.length} message{messages.length === 1 ? '' : 's'}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3 overflow-y-auto">
          {messages.map((m) => {
            const name = channelIconName(m.channel);
            const Icon = name === 'mail' ? Mail : name === 'hash' ? Hash : MessageCircle;
            return (
              <div key={m.id} className="rounded-xl border border-slate-200 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-900">{m.sender}</span>
                    <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${channelClasses(m.channel)}`}>
                      <Icon className="w-3 h-3" />
                      {m.channel}
                    </span>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priorityBadgeClasses(m.priority)}`}>
                    {priorityLabel(m.priority)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">{m.text}</p>
                <p className="mt-1.5 text-[11px] text-slate-400">{formatDateTime(m.timestamp)}</p>
              </div>
            );
          })}
          {messages.length === 0 && <p className="text-sm text-slate-400 text-center py-6">No messages found.</p>}
        </div>
      </div>
    </div>
  );
}
