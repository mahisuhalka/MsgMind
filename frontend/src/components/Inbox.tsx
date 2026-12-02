import { useState } from 'react';
import { ChevronDown, Clock, HelpCircle, Mail, Hash, MessageCircle } from 'lucide-react';
import type { ActionCard, Channel, Message } from '@/types';
import { channelClasses, channelIconName, formatTime, priorityBadgeClasses } from '@/lib/ui';
import { priorityLabel } from '@/data';

type Filter = 'all' | 'urgent' | 'important' | 'general';
type ChannelFilter = 'all' | Channel;

interface Props {
  messages: Message[];
  cards: ActionCard[];
}

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'urgent', label: 'Urgent' },
  { key: 'important', label: 'Important' },
  { key: 'general', label: 'General' },
];

const channelFilters: { key: ChannelFilter; label: string }[] = [
  { key: 'all', label: 'All Channels' },
  { key: 'Email', label: 'Email' },
  { key: 'WhatsApp', label: 'WhatsApp' },
  { key: 'Slack', label: 'Slack' },
];

const priorityBorderAccent: Record<Message['priority'], string> = {
  urgent: 'border-l-4 border-l-red-500',
  important: 'border-l-4 border-l-amber-400',
  general: '',
};

export function Inbox({ messages, cards }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');

  const shown = messages.filter((m) => {
    const matchesPriority = filter === 'all' || m.priority === filter;
    const matchesChannel = channelFilter === 'all' || m.channel === channelFilter;
    return matchesPriority && matchesChannel;
  });

  const counts: Record<Filter, number> = {
    all: messages.length,
    urgent: messages.filter((m) => m.priority === 'urgent').length,
    important: messages.filter((m) => m.priority === 'important').length,
    general: messages.filter((m) => m.priority === 'general').length,
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="px-5 pt-4 pb-3 border-b border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Prioritized Inbox</h2>
          <span className="text-[11px] font-medium text-slate-400">
            Showing {shown.length} of {messages.length}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                filter === f.key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
              {f.key === 'urgent' && (
                <span className={`rounded-full px-1.5 text-[10px] leading-4 font-semibold ${filter === f.key ? 'bg-red-500/90 text-white' : 'bg-red-100 text-red-700'}`}>
                  {counts.urgent}
                </span>
              )}
              {f.key === 'important' && (
                <span className={`rounded-full px-1.5 text-[10px] leading-4 font-semibold ${filter === f.key ? 'bg-amber-500/90 text-white' : 'bg-amber-100 text-amber-700'}`}>
                  {counts.important}
                </span>
              )}
              {f.key === 'general' && (
                <span className={`rounded-full px-1.5 text-[10px] leading-4 font-semibold ${filter === f.key ? 'bg-slate-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                  {counts.general}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {channelFilters.map((cf) => (
            <button
              key={cf.key}
              type="button"
              onClick={() => setChannelFilter(cf.key)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                channelFilter === cf.key
                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                  : 'text-slate-500 hover:bg-slate-100 border border-transparent'
              }`}
            >
              {cf.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 space-y-3 max-h-[calc(100vh-220px)] overflow-y-auto">
        {shown.length === 0 && (
          <p className="text-sm text-slate-400 text-center py-10">No messages match this filter.</p>
        )}
        {shown.map((m) => (
          <MessageCard key={m.id} message={m} hasCard={cards.some((c) => c.threadId === m.threadId)} />
        ))}
      </div>
    </div>
  );
}

function MessageCard({ message, hasCard }: { message: Message; hasCard: boolean }) {
  const [showReason, setShowReason] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const ChannelIcon = channelIconName(message.channel) === 'mail' ? Mail : channelIconName(message.channel) === 'hash' ? Hash : MessageCircle;
  const isLong = message.text.length > 180;

  return (
    <article
      className={`rounded-xl border border-slate-200 bg-white p-4 transition-all hover:shadow-md hover:border-slate-300 ${priorityBorderAccent[message.priority]}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center shrink-0">
            {message.sender.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium text-slate-900 truncate">{message.sender}</span>
              <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${channelClasses(message.channel)}`}>
                <ChannelIcon className="w-3 h-3" />
                {message.channel}
              </span>
              {hasCard && (
                <span className="rounded-md bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                  {message.threadId}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
              <Clock className="w-3 h-3" />
              {formatTime(message.timestamp)}
            </div>
          </div>
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${priorityBadgeClasses(message.priority)}`}>
          {priorityLabel(message.priority)}
        </span>
      </div>

      <p className={`mt-2.5 text-sm text-slate-700 leading-relaxed whitespace-pre-line ${!expanded && isLong ? 'line-clamp-3' : ''}`}>
        {message.text}
      </p>

      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-1 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}

      <div className="mt-3">
        <button
          onClick={() => setShowReason((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-1 text-[11px] font-medium text-sky-700 hover:bg-sky-100 transition-colors"
        >
          <HelpCircle className="w-3 h-3" />
          Why this priority?
          <ChevronDown className={`w-3 h-3 transition-transform ${showReason ? 'rotate-180' : ''}`} />
        </button>
        {showReason && (
          <p className="mt-2 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-600 leading-relaxed animate-[fadeUp_0.15s_ease-out]">
            {message.reasoning}
          </p>
        )}
      </div>
    </article>
  );
}