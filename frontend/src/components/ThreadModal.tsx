import {
  X,
  Mail,
  Hash,
  MessageCircle,
  MessagesSquare,
  Clock3,
} from 'lucide-react';

import type { Message } from '@/types';

import {
  channelClasses,
  channelIconName,
  formatDateTime,
  priorityBadgeClasses,
} from '@/lib/ui';

import { priorityLabel } from '@/data';

interface Props {
  threadId: string;
  messages: Message[];
  onClose: () => void;
}

export function ThreadModal({ threadId, messages, onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-[#171525]/45 backdrop-blur-[5px]"
        onClick={onClose}
      />

      <div className="relative flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_24px_80px_rgba(25,20,55,0.2)] animate-[fadeUp_0.2s_ease-out]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#efedf3] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f1effb] text-[#7565c9]">
              <MessagesSquare size={19} strokeWidth={1.8} />
            </div>

            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-[1.4px] text-[#9992bd]">
                Conversation history
              </div>

              <h3 className="mt-0.5 truncate text-sm font-semibold text-[#292735]">
                Thread {threadId}
              </h3>

              <p className="mt-0.5 text-[11px] text-[#9996a2]">
                {messages.length} message{messages.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close conversation"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#eeedf2] text-[#858290] transition-all hover:border-[#ddd8ee] hover:bg-[#f7f5ff] hover:text-[#7565c9]"
          >
            <X size={17} />
          </button>
        </div>

        {/* Message list */}
        <div className="overflow-y-auto bg-[#fcfbfd] p-4 sm:p-6">
          {messages.length > 0 ? (
            <div className="space-y-3">
              {messages.map((message, index) => {
                const iconName = channelIconName(message.channel);

                const ChannelIcon =
                  iconName === 'mail'
                    ? Mail
                    : iconName === 'hash'
                      ? Hash
                      : MessageCircle;

                return (
                  <article
                    key={message.id}
                    style={{ animationDelay: `${index * 45}ms` }}
                    className="rise rounded-xl border border-[#eeedf2] bg-white p-4 transition-all duration-200 hover:border-[#ded9ef] hover:shadow-[0_4px_16px_rgba(35,29,70,0.035)]"
                  >
                    {/* Sender and metadata */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f0eef9] text-xs font-bold text-[#7565c9]">
                          {message.sender?.charAt(0)?.toUpperCase() || '?'}
                        </div>

                        <div className="min-w-0">
                          <h4 className="truncate text-xs font-semibold text-[#343240]">
                            {message.sender}
                          </h4>

                          <div className="mt-1 flex items-center gap-1 text-[10px] text-[#a09daa]">
                            <Clock3 size={10} />
                            {formatDateTime(message.timestamp)}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold ${priorityBadgeClasses(message.priority)}`}
                      >
                        {priorityLabel(message.priority)}
                      </span>
                    </div>

                    {/* Channel */}
                    <div className="mt-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-medium ${channelClasses(message.channel)}`}
                      >
                        <ChannelIcon size={11} />
                        {message.channel}
                      </span>
                    </div>

                    {/* Message body */}
                    <p className="mt-3 whitespace-pre-wrap break-words text-[13px] leading-[1.75] text-[#5e5b69]">
                      {message.text}
                    </p>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#f1effb] text-[#8878cf]">
                <MessagesSquare size={21} />
              </div>

              <h4 className="text-sm font-semibold text-[#403d4d]">
                No messages found
              </h4>

              <p className="mt-1 text-xs text-[#a09daa]">
                This conversation doesn't contain any messages yet.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#efedf3] bg-white px-5 py-3.5 sm:px-6">
          <span className="text-[10px] text-[#aaa7b2]">
            Message history · {messages.length} total
          </span>

          <button
            onClick={onClose}
            className="rounded-lg border border-[#e9e7ef] px-3.5 py-2 text-xs font-semibold text-[#686575] transition-colors hover:border-[#d8d1ee] hover:bg-[#f8f6ff] hover:text-[#7565c9]"
          >
            Close thread
          </button>
        </div>
      </div>
    </div>
  );
}