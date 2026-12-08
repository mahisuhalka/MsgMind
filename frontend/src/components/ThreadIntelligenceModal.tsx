import React, { useCallback, useEffect, useState } from 'react';
import {
  summarizeThread,
  extractEventTimeline,
  askThreadQuestion,
} from '../lib/api';
import {
  X,
  Sparkles,
  CalendarDays,
  MessageCircleQuestion,
  Loader2,
  Target,
  ListChecks,
  Clock3,
  Lightbulb,
  AlertCircle,
  Send,
  Quote,
  UserRound,
  ArrowUpRight,
  Bot,
} from 'lucide-react';

interface Props {
  threadId: string | null;
  sender?: string;
  onClose: () => void;
}

type Tab = 'summary' | 'event' | 'ask';

interface ThreadSummary {
  one_line_purpose?: string;
  user_actions_required?: string[];
  deadlines_and_dates?: string[];
  key_updates?: string[];
}

interface EventMilestone {
  milestone: string;
  date?: string;
  time?: string;
  owner?: string;
  consequence_if_missed?: string;
}

interface EventTimeline {
  event_name?: string;
  organizer?: string;
  event_type?: string;
  timeline?: EventMilestone[];
}

interface ThreadAnswer {
  answer: string;
  evidence_excerpt?: string;
  is_ambiguous?: boolean;
  ambiguity_note?: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

const tabs: {
  id: Tab;
  label: string;
  description: string;
  icon: React.ElementType;
}[] = [
  {
    id: 'summary',
    label: 'Smart Summary',
    description: 'Understand the conversation',
    icon: Sparkles,
  },
  {
    id: 'event',
    label: 'Event Timeline',
    description: 'Track dates and milestones',
    icon: CalendarDays,
  },
  {
    id: 'ask',
    label: 'Ask Thread',
    description: 'Get answers from the thread',
    icon: MessageCircleQuestion,
  },
];

const SectionLabel = ({
  icon: Icon,
  children,
}: {
  icon: React.ElementType;
  children: React.ReactNode;
}) => (
  <div className="mb-3 flex items-center gap-2">
    <Icon size={15} className="text-[#7565c9]" />
    <h4 className="text-[13px] font-semibold tracking-tight text-[#29283a]">
      {children}
    </h4>
  </div>
);

const EmptyContent = ({
  title,
  description,
}: {
  title: string;
  description: string;
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#e8e5f0] bg-[#faf9fc] px-5 py-10 text-center">
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f0edfb]">
      <Sparkles size={19} className="text-[#7565c9]" />
    </div>
    <p className="text-sm font-semibold text-[#343246]">{title}</p>
    <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#858397]">
      {description}
    </p>
  </div>
);

export const ThreadIntelligenceModal: React.FC<Props> = ({
  threadId,
  sender,
  onClose,
}) => {
  const [tab, setTab] = useState<Tab>('summary');
  const [loading, setLoading] = useState(false);
  const [summaryData, setSummaryData] = useState<ThreadSummary | null>(null);
  const [eventData, setEventData] = useState<EventTimeline | null>(null);
  const [question, setQuestion] = useState('');
  const [qaResult, setQaResult] = useState<ThreadAnswer | null>(null);
  const [error, setError] = useState('');

  const handleLoadSummary = useCallback(async () => {
    if (!threadId || summaryData) return;

    setTab('summary');
    setLoading(true);
    setError('');

    try {
      const res = await summarizeThread(threadId);
      setSummaryData(res as ThreadSummary);
    } catch (e: unknown) {
      setError(getErrorMessage(e, 'Failed to summarize thread'));
    } finally {
      setLoading(false);
    }
  }, [threadId, summaryData]);

  const handleLoadEvent = async () => {
    setTab('event');

    if (eventData || !threadId) return;

    setLoading(true);
    setError('');

    try {
      const res = await extractEventTimeline(threadId);
      setEventData(res as EventTimeline);
    } catch (e: unknown) {
      setError(getErrorMessage(e, 'Failed to extract event timeline'));
    } finally {
      setLoading(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!question.trim() || !threadId) return;

    setLoading(true);
    setError('');
    setQaResult(null);

    try {
      const res = await askThreadQuestion(threadId, question.trim());
      setQaResult(res as ThreadAnswer);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Could not answer question'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'summary' && !summaryData && !loading && !error) {
      void handleLoadSummary();
    }
  }, [tab, summaryData, loading, error, handleLoadSummary]);

  if (!threadId) return null;

  const summarySections = [
    {
      title: 'Your Actions',
      icon: ListChecks,
      items: summaryData?.user_actions_required || [],
      empty: 'No specific actions were identified.',
    },
    {
      title: 'Deadlines & Dates',
      icon: Clock3,
      items: summaryData?.deadlines_and_dates || [],
      empty: 'No deadlines or dates were identified.',
    },
    {
      title: 'Key Updates',
      icon: Lightbulb,
      items: summaryData?.key_updates || [],
      empty: 'No additional updates were identified.',
    },
  ];

  const milestones = eventData?.timeline ?? [];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#171526]/40 p-3 backdrop-blur-[5px] sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-[0_24px_90px_rgba(31,25,57,0.20)]">
        {/* Header */}
        <div className="border-b border-[#efedf3] px-5 pb-5 pt-5 sm:px-7 sm:pt-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-[#f0edfb] text-[#7565c9]">
                <Sparkles size={21} />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold tracking-tight text-[#272638]">
                    Thread Intelligence
                  </h3>
                  <span className="rounded-full border border-[#e8e2fb] bg-[#f6f3ff] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#7565c9]">
                    AI POWERED
                  </span>
                </div>

                <p className="mt-1 text-xs text-[#858397]">
                  Extract insights, identify deadlines and ask questions.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#eeedf2] text-[#77758a] transition hover:border-[#ddd8ec] hover:bg-[#f7f6fa] hover:text-[#353349]"
            >
              <X size={17} />
            </button>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl bg-[#f8f7fa] px-3.5 py-2.5">
            <UserRound size={14} className="shrink-0 text-[#918da5]" />
            <span className="min-w-0 truncate text-xs font-medium text-[#555368]">
              {sender || 'Conversation'}
            </span>
            <span className="text-[#cfccd8]">·</span>
            <span className="min-w-0 truncate text-[11px] text-[#9996a8]">
              Thread ID: {threadId}
            </span>
          </div>
        </div>

        {/* Navigation */}
        <div className="grid grid-cols-3 gap-2 border-b border-[#efedf3] bg-[#fcfbfd] px-4 py-3 sm:px-6">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'summary') {
                    setTab('summary');
                    setError('');
                    return;
                  }

                  if (item.id === 'event') {
                    void handleLoadEvent();
                    return;
                  }

                  setTab('ask');
                  setError('');
                }}
                className={`group flex min-w-0 items-center gap-2.5 rounded-xl border px-2.5 py-3 text-left transition-all sm:px-3.5 ${
                  active
                    ? 'border-[#e3dcfa] bg-[#f5f2ff] shadow-[0_2px_8px_rgba(117,101,201,0.06)]'
                    : 'border-transparent bg-transparent hover:border-[#efedf3] hover:bg-white'
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                    active
                      ? 'bg-white text-[#7565c9] shadow-sm'
                      : 'bg-[#f1f0f4] text-[#89869b] group-hover:text-[#7565c9]'
                  }`}
                >
                  <Icon size={16} />
                </div>

                <div className="min-w-0">
                  <p
                    className={`truncate text-[11px] font-semibold sm:text-xs ${
                      active ? 'text-[#55459f]' : 'text-[#555368]'
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className="mt-0.5 hidden truncate text-[10px] text-[#9996a8] sm:block">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="min-h-[280px] flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {loading && (
            <div className="flex min-h-[250px] flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1edff]">
                <Loader2 size={22} className="animate-spin text-[#7565c9]" />
              </div>
              <p className="text-sm font-semibold text-[#39374d]">
                Analysing your conversation
              </p>
              <p className="mt-1 text-xs text-[#9290a2]">
                Extracting useful information with AI...
              </p>
              <div className="mt-5 h-1 w-40 overflow-hidden rounded-full bg-[#efedf5]">
                <div className="h-full w-1/2 animate-pulse rounded-full bg-[#9a8cde]" />
              </div>
            </div>
          )}

          {error && !loading && (
            <div className="mb-4 flex items-start gap-3 rounded-xl border border-[#f5dddd] bg-[#fff8f7] p-4">
              <AlertCircle size={17} className="mt-0.5 shrink-0 text-[#d66b6b]" />
              <div>
                <p className="text-xs font-semibold text-[#a94d4d]">
                  Something went wrong
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#9b6969]">
                  {error}
                </p>
                <button
                  onClick={() => {
                    setError('');
                    if (tab === 'summary') void handleLoadSummary();
                    if (tab === 'event') void handleLoadEvent();
                  }}
                  className="mt-2 text-xs font-semibold text-[#7565c9] hover:underline"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          {/* Smart Summary */}
          {tab === 'summary' && !loading && !error && summaryData && (
            <div className="space-y-6">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Target size={15} className="text-[#7565c9]" />
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#89869b]">
                    Conversation overview
                  </span>
                </div>

                <div className="relative overflow-hidden rounded-2xl border border-[#e8e2fa] bg-gradient-to-br from-[#f7f4ff] via-[#faf9ff] to-[#f5f7ff] p-5">
                  <div className="absolute -right-5 -top-7 h-28 w-28 rounded-full bg-[#e8e0ff]/40 blur-2xl" />

                  <div className="relative">
                    <div className="mb-2 flex items-center gap-2">
                      <Sparkles size={14} className="text-[#7565c9]" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#7565c9]">
                        Main purpose
                      </span>
                    </div>

                    <p className="text-sm font-medium leading-7 text-[#39364f]">
                      {summaryData.one_line_purpose || 'No purpose summary available.'}
                    </p>
                  </div>
                </div>
              </div>

              {summarySections.map((section) => {
                const Icon = section.icon;

                return (
                  <section key={section.title}>
                    <SectionLabel icon={Icon}>{section.title}</SectionLabel>

                    {section.items.length > 0 ? (
                      <div className="space-y-2">
                        {section.items.map((item, index) => (
                          <div
                            key={index}
                            className="flex items-start gap-3 rounded-xl border border-[#eeedf3] bg-white px-3.5 py-3 transition hover:border-[#e2ddf2] hover:bg-[#fdfcff]"
                          >
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9181d2]" />
                            <p className="text-[13px] leading-relaxed text-[#555368]">
                              {item}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="rounded-xl bg-[#f9f8fb] px-4 py-3 text-xs text-[#9693a5]">
                        {section.empty}
                      </p>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {tab === 'summary' && !loading && !error && !summaryData && (
            <EmptyContent
              title="Preparing your summary"
              description="Your conversation insights will appear here shortly."
            />
          )}

          {/* Event Timeline */}
          {tab === 'event' && !loading && !error && eventData && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#eee7d8] bg-gradient-to-br from-[#fffaf0] to-[#fffdf9] p-5">
                <div className="mb-2 flex items-center gap-2">
                  <CalendarDays size={15} className="text-[#b58a4c]" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#a27c43]">
                    Event overview
                  </span>
                </div>

                <h4 className="text-base font-bold tracking-tight text-[#3e3940]">
                  {eventData.event_name || 'Event Details'}
                </h4>

                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="rounded-lg border border-[#eee5d5] bg-white/80 px-2.5 py-1.5 text-[11px] text-[#777080]">
                    Organizer: <strong className="text-[#514b59]">{eventData.organizer || 'Unclear'}</strong>
                  </span>
                  <span className="rounded-lg border border-[#eee5d5] bg-white/80 px-2.5 py-1.5 text-[11px] text-[#777080]">
                    Type: <strong className="text-[#514b59]">{eventData.event_type || 'Unclear'}</strong>
                  </span>
                </div>
              </div>

              <div>
                <SectionLabel icon={Clock3}>Milestones & schedule</SectionLabel>

                {milestones.length > 0 ? (
                  <div className="relative ml-2 space-y-0">
                    <div className="absolute bottom-5 left-[5px] top-3 w-px bg-[#e8e3f2]" />

                    {milestones.map((milestone, index) => (
                      <div key={index} className="relative flex gap-4 pb-5 last:pb-0">
                        <div className="relative z-10 mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-[3px] border-[#b4a7e7] bg-white shadow-[0_0_0_3px_#f4f1fc]" />

                        <div className="min-w-0 flex-1 rounded-xl border border-[#eeedf3] bg-white p-4 transition hover:border-[#e1dcf0]">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <h5 className="text-[13px] font-semibold text-[#39374b]">
                              {milestone.milestone}
                            </h5>
                            <ArrowUpRight size={14} className="shrink-0 text-[#aaa6b9]" />
                          </div>

                          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#858397]">
                            <span className="flex items-center gap-1">
                              <CalendarDays size={12} />
                              {milestone.date || 'Date unclear'}
                              {milestone.time ? ` at ${milestone.time}` : ''}
                            </span>
                            <span className="flex items-center gap-1">
                              <UserRound size={12} />
                              {milestone.owner || 'Owner unclear'}
                            </span>
                          </div>

                          {milestone.consequence_if_missed &&
                            milestone.consequence_if_missed !== 'Unclear' && (
                              <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#fff6f5] px-3 py-2">
                                <AlertCircle size={13} className="mt-0.5 shrink-0 text-[#cf7770]" />
                                <p className="text-[11px] leading-relaxed text-[#a9635e]">
                                  <strong>If missed:</strong> {milestone.consequence_if_missed}
                                </p>
                              </div>
                            )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyContent
                    title="No milestones found"
                    description="The conversation did not contain any clearly identifiable event milestones."
                  />
                )}
              </div>
            </div>
          )}

          {tab === 'event' && !loading && !error && !eventData && (
            <EmptyContent
              title="Extracting event details"
              description="Dates, owners and important milestones will appear here."
            />
          )}

          {/* Ask Thread */}
          {tab === 'ask' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#e8e2fa] bg-gradient-to-br from-[#f7f4ff] to-[#faf9ff] p-5">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#7565c9] shadow-sm">
                    <Bot size={17} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#45405e]">
                      Ask your conversation
                    </p>
                    <p className="text-[10px] text-[#89849f]">
                      Answers grounded in your thread
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-xs leading-relaxed text-[#77728e]">
                  Need a specific detail? Ask about deadlines, decisions, action items,
                  submission links or anything discussed in this conversation.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    'What is the exact deadline?',
                    'What actions do I need to take?',
                    'Were any links shared?',
                  ].map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => setQuestion(suggestion)}
                      className="rounded-lg border border-[#e8e2f5] bg-white/80 px-2.5 py-1.5 text-[10px] font-medium text-[#71669e] transition hover:border-[#cfc5ef] hover:bg-white"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAsk} className="space-y-2">
                <label className="text-xs font-semibold text-[#4b495e]">
                  Your question
                </label>

                <div className="flex items-center gap-2 rounded-xl border border-[#e8e6ee] bg-white p-2 transition focus-within:border-[#b9aceb] focus-within:ring-4 focus-within:ring-[#7565c9]/[0.07]">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask something about this conversation..."
                    className="min-w-0 flex-1 bg-transparent px-2 py-2 text-xs text-[#39374b] outline-none placeholder:text-[#aaa7b6]"
                  />

                  <button
                    type="submit"
                    disabled={loading || !question.trim()}
                    className="flex shrink-0 items-center gap-2 rounded-lg bg-[#7565c9] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_3px_10px_rgba(117,101,201,0.2)] transition hover:bg-[#6655b8] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Send size={13} />
                    Ask
                  </button>
                </div>
              </form>

              {qaResult && !loading && (
                <div className="overflow-hidden rounded-2xl border border-[#e8e5f0] bg-white">
                  <div className="flex items-center gap-2 border-b border-[#efedf3] bg-[#faf9fc] px-4 py-3">
                    <Sparkles size={14} className="text-[#7565c9]" />
                    <span className="text-[11px] font-bold text-[#555168]">
                      AI response
                    </span>
                  </div>

                  <div className="space-y-4 p-4">
                    <p className="whitespace-pre-wrap text-[13px] leading-7 text-[#4e4c61]">
                      {qaResult.answer}
                    </p>

                    {qaResult.evidence_excerpt && (
                      <div className="rounded-xl border border-[#eeedf3] bg-[#faf9fc] p-3.5">
                        <div className="mb-2 flex items-center gap-2">
                          <Quote size={13} className="text-[#9181d2]" />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#89869b]">
                            Supporting evidence
                          </span>
                        </div>
                        <blockquote className="border-l-2 border-[#b5a7e9] pl-3 text-xs italic leading-relaxed text-[#77748a]">
                          "{qaResult.evidence_excerpt}"
                        </blockquote>
                      </div>
                    )}

                    {qaResult.is_ambiguous && qaResult.ambiguity_note && (
                      <div className="flex items-start gap-2 rounded-xl border border-[#f0e6cf] bg-[#fffbf2] p-3">
                        <AlertCircle size={14} className="mt-0.5 shrink-0 text-[#b58a4c]" />
                        <div>
                          <p className="text-[10px] font-bold text-[#96713b]">
                            Ambiguous information
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#8b795d]">
                            {qaResult.ambiguity_note}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#efedf3] bg-[#fcfbfd] px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8b7bd0]" />
            <span className="text-[10px] text-[#9290a2]">
              Powered by MsgMind Intelligence
            </span>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg border border-[#e8e6ee] bg-white px-4 py-2 text-xs font-semibold text-[#626075] transition hover:border-[#d8d3e6] hover:bg-[#f8f7fa]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};