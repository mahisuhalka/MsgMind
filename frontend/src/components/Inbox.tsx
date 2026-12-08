import { useState } from 'react';
import {
  ChevronDown,
  Clock,
  HelpCircle,
  Mail,
  Hash,
  MessageCircle,
  Inbox as InboxIcon,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';

import type { ActionCard, Channel, Message } from '@/types';
import {
  channelClasses,
  channelIconName,
  formatTime,
  priorityBadgeClasses,
} from '@/lib/ui';
import { priorityLabel } from '@/data';

type Filter = 'all' | 'urgent' | 'important' | 'general';
type ChannelFilter = 'all' | Channel;

interface Props {
  messages: Message[];
  cards: ActionCard[];
}

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All messages' },
  { key: 'urgent', label: 'Urgent' },
  { key: 'important', label: 'Important' },
  { key: 'general', label: 'General' },
];

const channelFilters: { key: ChannelFilter; label: string }[] = [
  { key: 'all', label: 'All channels' },
  { key: 'Email', label: 'Email' },
  { key: 'WhatsApp', label: 'WhatsApp' },
  { key: 'Slack', label: 'Slack' },
];

const priorityAccent: Record<Message['priority'], string> = {
  urgent: 'before:bg-rose-500',
  important: 'before:bg-amber-400',
  general: 'before:bg-transparent',
};

const priorityDot: Record<Message['priority'], string> = {
  urgent: 'bg-rose-500',
  important: 'bg-amber-400',
  general: 'bg-slate-300',
};

export function Inbox({ messages, cards }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [channelFilter, setChannelFilter] =
    useState<ChannelFilter>('all');

  const shown = messages.filter((message) => {
    const matchesPriority =
      filter === 'all' || message.priority === filter;

    const matchesChannel =
      channelFilter === 'all' ||
      message.channel === channelFilter;

    return matchesPriority && matchesChannel;
  });

  const counts: Record<Filter, number> = {
    all: messages.length,
    urgent: messages.filter((m) => m.priority === 'urgent').length,
    important: messages.filter((m) => m.priority === 'important').length,
    general: messages.filter((m) => m.priority === 'general').length,
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_24px_rgba(30,30,60,0.035)]">

      {/* Inbox heading */}
      <div className="border-b border-slate-100 px-5 pb-4 pt-5 sm:px-6">

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-100 bg-violet-50 text-violet-600">
              <InboxIcon size={19} strokeWidth={1.8} />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">
                  Prioritized inbox
                </h2>
                <Sparkles
                  size={14}
                  className="text-violet-400"
                />
              </div>

              <p className="mt-0.5 text-xs text-slate-400">
                Your messages, intelligently organized
              </p>
            </div>
          </div>

          <div className="shrink-0 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5">
            <span className="text-xs font-semibold tabular-nums text-slate-700">
              {shown.length}
            </span>
            <span className="ml-1 text-[10px] text-slate-400">
              / {messages.length}
            </span>
          </div>
        </div>

        {/* Priority filters */}
        <div className="mt-5 flex flex-wrap gap-1.5">
          {filters.map((f) => {
            const active = filter === f.key;

            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all duration-200 ${
                  active
                    ? 'border-slate-800 bg-slate-800 text-white shadow-sm'
                    : 'border-transparent bg-slate-50 text-slate-500 hover:border-slate-200 hover:bg-white hover:text-slate-800'
                }`}
              >
                {f.label}

                {f.key !== 'all' && (
                  <span
                    className={`min-w-[19px] rounded-md px-1 py-0.5 text-center text-[10px] font-semibold tabular-nums ${
                      active
                        ? 'bg-white/15 text-white'
                        : f.key === 'urgent'
                          ? 'bg-rose-50 text-rose-600'
                          : f.key === 'important'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-200/70 text-slate-500'
                    }`}
                  >
                    {counts[f.key]}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Channel filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Source
          </span>

          {channelFilters.map((cf) => {
            const active = channelFilter === cf.key;

            return (
              <button
                key={cf.key}
                type="button"
                onClick={() => setChannelFilter(cf.key)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all duration-200 ${
                  active
                    ? 'border-violet-200 bg-violet-50 text-violet-700'
                    : 'border-transparent text-slate-400 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-600'
                }`}
              >
                {cf.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Message list */}
      <div className="max-h-[calc(100vh-220px)] space-y-3 overflow-y-auto bg-[#fafafd]/70 p-4 sm:p-5">

        {shown.length === 0 && (
          <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-5 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
              <InboxIcon size={22} strokeWidth={1.5} />
            </div>

            <p className="text-sm font-semibold text-slate-700">
              No messages found
            </p>

            <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-slate-400">
              There are no messages matching these filters. Try another category.
            </p>

            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setChannelFilter('all');
              }}
              className="mt-4 text-xs font-semibold text-violet-600 transition-colors hover:text-violet-800"
            >
              Clear all filters
            </button>
          </div>
        )}

        {shown.map((message) => (
          <MessageCard
            key={message.id}
            message={message}
            hasCard={cards.some(
              (card) => card.threadId === message.threadId
            )}
          />
        ))}
      </div>

      {/* Inbox footer */}
      {shown.length > 0 && (
        <div className="flex items-center justify-between border-t border-slate-100 bg-white px-5 py-3">
          <span className="text-[10px] text-slate-400">
            Showing {shown.length} of {messages.length} messages
          </span>

          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600">
            AI prioritized
            <Sparkles size={11} />
          </span>
        </div>
      )}
    </section>
  );
}

function MessageCard({
  message,
  hasCard,
}: {
  message: Message;
  hasCard: boolean;
}) {
  const [showReason, setShowReason] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const iconName = channelIconName(message.channel);

  const ChannelIcon =
    iconName === 'mail'
      ? Mail
      : iconName === 'hash'
        ? Hash
        : MessageCircle;

  const isLong = message.text.length > 180;

  return (
    <article
      className={`group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(30,30,60,0.025)] transition-all duration-200 before:absolute before:bottom-0 before:left-0 before:top-0 before:w-[3px] hover:-translate-y-[1px] hover:border-slate-300 hover:shadow-[0_8px_24px_rgba(30,30,60,0.055)] ${priorityAccent[message.priority]}`}
    >
      {/* Sender information */}
      <div className="flex items-start justify-between gap-3">

        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-violet-100 bg-gradient-to-br from-violet-50 to-indigo-50 text-[11px] font-bold tracking-wide text-violet-700">
            {message.sender.slice(0, 2).toUpperCase()}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="max-w-[170px] truncate text-[13px] font-semibold text-slate-800">
                {message.sender}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${channelClasses(message.channel)}`}
              >
                <ChannelIcon size={11} />
                {message.channel}
              </span>

              {hasCard && (
                <span className="inline-flex items-center gap-1 rounded-md border border-violet-100 bg-violet-50/70 px-1.5 py-0.5 text-[10px] font-medium text-violet-600">
                  <ArrowUpRight size={10} />
                  Action linked
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-400">
              <Clock size={11} />
              {formatTime(message.timestamp)}
            </div>
          </div>
        </div>

        {/* Priority badge */}
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${priorityBadgeClasses(message.priority)}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${priorityDot[message.priority]}`}
          />
          {priorityLabel(message.priority)}
        </span>
      </div>

      {/* Message content */}
      <div className="mt-4">
        <p
          className={`whitespace-pre-line text-[13px] leading-[1.75] text-slate-600 ${
            !expanded && isLong ? 'line-clamp-3' : ''
          }`}
        >
          {message.text}
        </p>

        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 transition-colors hover:text-violet-800"
          >
            {expanded ? 'Show less' : 'Read full message'}
            <ChevronDown
              size={12}
              className={`transition-transform duration-200 ${
                expanded ? 'rotate-180' : ''
              }`}
            />
          </button>
        )}
      </div>

      {/* AI reasoning */}
      <div className="mt-4 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => setShowReason((value) => !value)}
          aria-expanded={showReason}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all duration-200 ${
            showReason
              ? 'bg-violet-50 text-violet-700'
              : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'
          }`}
        >
          <HelpCircle size={13} />
          Why this priority?

          <ChevronDown
            size={12}
            className={`transition-transform duration-200 ${
              showReason ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showReason && (
          <div className="mt-3 rounded-xl border border-violet-100/80 bg-gradient-to-br from-violet-50/70 to-indigo-50/40 p-3">
            <div className="mb-1.5 flex items-center gap-1.5">
              <Sparkles size={12} className="text-violet-500" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-violet-700">
                AI analysis
              </span>
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              {message.reasoning}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}