import { useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import type { Channel, Message } from '@/types';
import { channelMeta, formatTime, priorityBadgeClasses } from '@/lib/ui';
import { priorityLabel } from '@/data';
import type { Filter } from '@/components/StatsRow';

type ChannelFilter = 'all' | Channel;

interface Props {
  messages: Message[];
  filter: Filter;
  onFilter: (f: Filter) => void;
  search: string;
}

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'urgent', label: 'Urgent' },
  { key: 'important', label: 'Important' },
  { key: 'general', label: 'General' },
];

const channels: ChannelFilter[] = ['all', 'Email', 'WhatsApp', 'Slack'];
const rank = { urgent: 0, important: 1, general: 2 };

export function Inbox({ messages, filter, onFilter, search }: Props) {
  const [channel, setChannel] = useState<ChannelFilter>('all');
  const q = search.trim().toLowerCase();

  const shown = messages
    .filter(
      (m) =>
        (filter === 'all' || m.priority === filter) &&
        (channel === 'all' || m.channel === channel) &&
        (!q || `${m.sender} ${m.text}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => rank[a.priority] - rank[b.priority] || b.timestamp - a.timestamp);

  return (
    <section className="surface overflow-hidden">
      <div className="border-b border-line p-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Prioritized inbox</h2>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value as ChannelFilter)}
            aria-label="Filter by channel"
            className="field w-auto py-1.5 text-xs font-semibold"
          >
            {channels.map((c) => (
              <option key={c} value={c}>{c === 'all' ? 'All channels' : c}</option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex gap-1 overflow-x-auto rounded-lg bg-canvas p-1">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => onFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === f.key ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {f.label}
              <span className="ml-1.5 tabular-nums text-ink-muted">
                {f.key === 'all' ? messages.length : messages.filter((m) => m.priority === f.key).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-line lg:max-h-[720px] lg:overflow-y-auto">
        {shown.length === 0 && (
          <div className="px-5 py-14 text-center">
            <p className="text-sm font-semibold">No messages match</p>
            <p className="mt-1 text-sm text-ink-muted">Clear the search or choose a different filter.</p>
          </div>
        )}
        {shown.map((m) => <MessageRow key={m.id} message={m} />)}
      </div>
    </section>
  );
}

function MessageRow({ message }: { message: Message }) {
  const [showReason, setShowReason] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { icon: Icon, classes } = channelMeta[message.channel];
  const isLong = message.text.length > 180;

  return (
    <article className="flex gap-3.5 px-4 py-4 transition-colors hover:bg-slate-50/70 sm:px-5">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${classes}`} title={message.channel}>
        <Icon className="h-[18px] w-[18px]" />
        <span className="sr-only">{message.channel}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-sans text-sm font-semibold">{message.sender}</h3>
          <span className={`chip shrink-0 ${priorityBadgeClasses(message.priority)}`}>{priorityLabel(message.priority)}</span>
          <time className="ml-auto shrink-0 text-xs tabular-nums text-ink-muted">{formatTime(message.timestamp)}</time>
        </div>
        <p className={`mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft ${!expanded && isLong ? 'line-clamp-3' : ''}`}>
          {message.text}
        </p>
        <div className="mt-2 flex flex-wrap gap-4 text-xs font-semibold">
          <button onClick={() => setShowReason((v) => !v)} aria-expanded={showReason} className="inline-flex items-center gap-1 text-brand hover:text-brand-dark">
            <Sparkles className="h-3.5 w-3.5" />
            Why this priority?
            <ChevronDown className={`h-3 w-3 transition-transform ${showReason ? 'rotate-180' : ''}`} />
          </button>
          {isLong && (
            <button onClick={() => setExpanded((e) => !e)} className="text-ink-muted hover:text-ink">
              {expanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>
        {showReason && <p className="mt-2 rounded-lg bg-brand-tint px-3 py-2 text-sm leading-relaxed">{message.reasoning}</p>}
      </div>
    </article>
  );
}
