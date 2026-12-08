import React, { useState } from 'react';
import type { ActionCard, Message } from '@/types';
import {
  fetchDailyBriefing,
  fetchConsolidatedTimeline,
  fetchTeamBoard,
  fetchCommitments,
  redactText,
} from '@/lib/api';
import {
  Sparkles,
  CalendarDays,
  Users,
  ShieldCheck,
  RefreshCw,
  ChevronDown,
  AlertTriangle,
  Clock3,
  CheckCircle2,
  MessageSquare,
  LockKeyhole,
  ScanSearch,
  CircleDot,
  FileCheck2,
  Inbox as InboxIcon,
} from 'lucide-react';

interface ExtrasProps {
  online: boolean;
  messages?: Message[];
  cards?: ActionCard[];
}

interface DailyBriefing {
  top_three_priorities: string[];
  due_today: string[];
  due_tomorrow: string[];
  awaiting_user_response: string[];
  waiting_on_others: string[];
}

interface TimelineItem {
  event_or_task: string;
  date_time: string;
  item_type: string;
  owner: string;
  confidence: string;
  has_conflict: boolean;
  conflict_note: string;
}

interface TeamBoardItem {
  task: string;
  owner: string;
  deadline: string;
  blocker: string;
}

interface CommitmentItem {
  description: string;
  person_responsible: string;
  status: string;
  deadline: string;
}

interface RedactionResult {
  redacted_text: string;
  detected_sensitive_items: string[];
  risk_level: string;
}

const panelClass =
  'rise mt-4 rounded-2xl border border-[#eae9ef] bg-white shadow-[0_3px_14px_rgba(35,29,70,0.025)]';

const headingClass =
  'text-[15px] font-semibold tracking-[-0.3px] text-[#292735]';

const descriptionClass =
  'mt-0.5 text-xs leading-relaxed text-[#92909d]';

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#7565c9] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_3px_10px_rgba(117,101,201,0.16)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#6655ba] hover:shadow-[0_5px_14px_rgba(117,101,201,0.23)] disabled:pointer-events-none disabled:opacity-50';

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#e9e7ef] bg-white px-3.5 py-2 text-xs font-semibold text-[#666373] transition-all duration-200 hover:border-[#d5cfee] hover:bg-[#faf9ff] hover:text-[#7565c9] disabled:pointer-events-none disabled:opacity-50';

const SectionHeading = ({
  icon: Icon,
  eyebrow,
  title,
  description,
}: {
  icon: typeof Sparkles;
  eyebrow: string;
  title: string;
  description: string;
}) => (
  <div className="flex items-start gap-2.5">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f2efff] text-[#7565c9]">
      <Icon size={18} strokeWidth={1.8} />
    </div>
    <div className="min-w-0">
      <div className="mb-0.5 text-[9px] font-bold uppercase tracking-[1.5px] text-[#9992bd]">
        {eyebrow}
      </div>
      <h2 className={headingClass}>{title}</h2>
      <p className={descriptionClass}>{description}</p>
    </div>
  </div>
);

const EmptyState = ({
  icon: Icon,
  message,
}: {
  icon: typeof InboxIcon;
  message: string;
}) => (
  <div className="flex min-h-[76px] flex-col items-center justify-center rounded-xl border border-dashed border-[#e9e7ef] bg-[#fcfbfd] px-3 py-3.5 text-center">
    <Icon size={17} className="mb-1.5 text-[#b8b4c5]" strokeWidth={1.7} />
    <p className="text-xs text-[#9693a0]">{message}</p>
  </div>
);

export const DailyBriefingBanner: React.FC<ExtrasProps> = ({
  online,
  messages = [],
  cards = [],
}) => {
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const buildLocalBriefing = (): DailyBriefing => {
    const getPriority = (m: Message) =>
      m.priority || (m as unknown as { category?: string }).category || 'general';

    const urgentMsgs = messages
      .filter((m) => getPriority(m) === 'urgent')
      .map(
        (m) => `${m.sender}: ${m.text.slice(0, 75)}${m.text.length > 75 ? '...' : ''}`
      );

    const activePending = cards.filter((c) => c.status === 'pending');

    const dueTodayList = activePending
      .filter((c) => /today|tonight|eod|\d+\s*(am|pm)/i.test(c.deadline || ''))
      .map((c) => `${c.title} (${c.deadline})`);

    const dueTomorrowList = activePending
      .filter((c) => /tomorrow/i.test(c.deadline || ''))
      .map((c) => `${c.title} (${c.deadline})`);

    const reviewCards = cards
      .filter((c) => c.status === 'needs-review')
      .map((c) => `Review: ${c.title}${c.deadline ? ` (${c.deadline})` : ''}`);

    const otherPending = activePending
      .filter((c) => !c.deadline)
      .map((c) => c.title);

    return {
      top_three_priorities: [...urgentMsgs, ...otherPending, ...dueTodayList].slice(
        0,
        3
      ),
      due_today: dueTodayList.length
        ? dueTodayList
        : activePending
            .slice(0, 2)
            .map((c) => `${c.title}${c.deadline ? ` (${c.deadline})` : ''}`),
      due_tomorrow: dueTomorrowList,
      awaiting_user_response: reviewCards,
      waiting_on_others: [],
    };
  };

  const loadBriefing = async () => {
    setOpen(true);
    setLoading(true);

    try {
      if (online) {
        const res = await fetchDailyBriefing();
        setBriefing(res as DailyBriefing);
      } else {
        setBriefing(buildLocalBriefing());
      }
    } catch {
      setBriefing(buildLocalBriefing());
    } finally {
      setLoading(false);
    }
  };

  const priorityItems = briefing?.top_three_priorities || [];

  const deadlineItems = [
    ...(briefing?.due_today || []),
    ...(briefing?.due_tomorrow || []),
  ];

  const blockerItems = [
    ...(briefing?.awaiting_user_response || []),
    ...(briefing?.waiting_on_others || []),
  ];

  const briefingGroups = [
    {
      title: 'Top priorities',
      subtitle: 'Items that need attention',
      items: priorityItems,
      icon: AlertTriangle,
      color: 'text-rose-600',
      iconBg: 'bg-rose-50',
      border: 'border-rose-100',
      empty: 'No urgent items right now.',
    },
    {
      title: 'Upcoming deadlines',
      subtitle: 'Today and tomorrow',
      items: deadlineItems,
      icon: CalendarDays,
      color: 'text-amber-600',
      iconBg: 'bg-amber-50',
      border: 'border-amber-100',
      empty: 'No urgent deadlines coming up.',
    },
    {
      title: 'Awaiting response',
      subtitle: 'Pending replies and blockers',
      items: blockerItems,
      icon: MessageSquare,
      color: 'text-violet-600',
      iconBg: 'bg-violet-50',
      border: 'border-violet-100',
      empty: 'All threads are up to date.',
    },
  ];

  return (
    <section className={panelClass}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <SectionHeading
          icon={Sparkles}
          eyebrow="AI intelligence"
          title="Daily Action Briefing"
          description="A quick overview of priorities, deadlines and pending responses."
        />

        <button
          onClick={open ? () => setOpen(false) : loadBriefing}
          className={open ? secondaryButton : primaryButton}
        >
          {open ? (
            <>
              <ChevronDown size={15} className="rotate-180" />
              Hide briefing
            </>
          ) : (
            <>
              <Sparkles size={14} />
              Generate today's brief
            </>
          )}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#f0eff3] bg-[#fcfbfd] p-4 sm:p-5">
          {loading && (
            <div
              className="grid grid-cols-1 gap-2.5 md:grid-cols-3"
              aria-label="Synthesizing daily brief"
            >
              {[0, 1, 2].map((n) => (
                <div key={n} className="skeleton h-28 rounded-xl" />
              ))}
            </div>
          )}

          {briefing && !loading && (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {briefingGroups.map((group, index) => {
                const Icon = group.icon;

                return (
                  <div
                    key={group.title}
                    style={{ animationDelay: `${index * 90}ms` }}
                    className={`rise rounded-xl border ${group.border} bg-white p-3`}
                  >
                    <div className="mb-2.5 flex items-start gap-2.5">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${group.iconBg} ${group.color}`}
                      >
                        <Icon size={16} />
                      </div>
                      <div>
                        <h3 className="text-xs font-semibold text-[#343240]">
                          {group.title}
                        </h3>
                        <p className="mt-0.5 text-[10px] text-[#a09daa]">
                          {group.subtitle}
                        </p>
                      </div>
                    </div>

                    {group.items.length === 0 ? (
                      <p className="rounded-lg bg-[#faf9fc] px-2.5 py-2 text-xs text-[#9b98a5]">
                        {group.empty}
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {group.items.map((item, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-xs leading-relaxed text-[#696775]"
                          >
                            <span
                              className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${group.color.replace('text-', 'bg-')}`}
                            />
                            {item}
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-2.5 border-t border-[#f2f0f4] pt-2 text-[10px] font-medium text-[#aaa7b2]">
                      {group.items.length} item
                      {group.items.length === 1 ? '' : 's'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export const MasterTimelinePanel: React.FC<ExtrasProps> = ({
  online,
  cards = [],
}) => {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(false);

  const buildLocalTimeline = (): TimelineItem[] =>
    cards
      .filter((c) => Boolean(c.deadline && c.deadline.trim()))
      .map((c) => ({
        event_or_task: c.title,
        date_time: c.deadline || '',
        item_type:
          c.status === 'completed'
            ? 'Completed'
            : c.status === 'needs-review'
              ? 'Needs Review'
              : 'Deadline',
        owner: c.evidence?.source || 'Unassigned',
        confidence: c.status === 'needs-review' ? 'Low (Ambiguous)' : 'High',
        has_conflict: c.status === 'needs-review',
        conflict_note:
          c.status === 'needs-review'
            ? 'Conflicting dates detected in message thread'
            : '',
      }));

  const load = async () => {
    setLoading(true);

    try {
      if (online) {
        const res = await fetchConsolidatedTimeline();
        const timeline = res.timeline as TimelineItem[] | undefined;

        setItems(timeline?.length ? timeline : buildLocalTimeline());
      } else {
        setItems(buildLocalTimeline());
      }
    } catch {
      setItems(buildLocalTimeline());
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={panelClass}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <SectionHeading
          icon={CalendarDays}
          eyebrow="Schedule intelligence"
          title="Consolidated Master Timeline"
          description="Your dates, meetings and deadlines in one chronological view."
        />

        <button onClick={load} disabled={loading} className={primaryButton}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Extracting...' : 'Refresh timeline'}
        </button>
      </div>

      <div className="border-t border-[#f0eff3] p-4 sm:p-5">
        {items.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            message='Select "Refresh timeline" to extract dates and deadlines from your messages.'
          />
        ) : (
          <div className="relative space-y-2">
            <div className="absolute bottom-4 left-[15px] top-4 w-px bg-[#e9e6f2]" />

            {items.map((item, idx) => (
              <div
                key={idx}
                style={{ animationDelay: `${idx * 70}ms` }}
                className={`rise relative flex gap-2.5 rounded-xl border p-3 transition-colors ${
                  item.has_conflict
                    ? 'border-amber-200 bg-[#fffcf5]'
                    : 'border-[#eeedf2] bg-white hover:border-[#ddd8ee]'
                }`}
              >
                <div
                  className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    item.has_conflict
                      ? 'bg-amber-100 text-amber-600'
                      : item.item_type === 'Completed'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-[#f1effb] text-[#7565c9]'
                  }`}
                >
                  {item.has_conflict ? (
                    <AlertTriangle size={15} />
                  ) : item.item_type === 'Completed' ? (
                    <CheckCircle2 size={15} />
                  ) : (
                    <Clock3 size={15} />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-xs font-semibold leading-snug text-[#343240]">
                      {item.event_or_task}
                    </h3>

                    <span className="rounded-lg border border-[#eae7f4] bg-[#f8f6ff] px-2 py-0.5 text-[10px] font-semibold text-[#7565c9]">
                      {item.date_time || 'Date unspecified'}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[#9996a2]">
                    <span>{item.item_type}</span>
                    <span>Owner: {item.owner}</span>
                    <span>Confidence: {item.confidence}</span>
                  </div>

                  {item.has_conflict && (
                    <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800">
                      <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                      <span>{item.conflict_note}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {items.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5 border-t border-[#f0eff3] pt-2.5 text-[10px] text-[#a09daa]">
            <CircleDot size={12} />
            {items.length} timeline item{items.length === 1 ? '' : 's'} extracted
          </div>
        )}
      </div>
    </section>
  );
};

export const TeamCommitmentsPanel: React.FC<ExtrasProps> = ({
  online,
  cards = [],
}) => {
  const [board, setBoard] = useState<TeamBoardItem[]>([]);
  const [commitments, setCommitments] = useState<CommitmentItem[]>([]);
  const [loading, setLoading] = useState(false);

  const buildLocalTeam = () => {
    const promiseRegex =
      /\b(i'?ll|i will|let me|i can|i am taking|i'm taking|will send|will share|will submit)\b/i;

    const localBoard: TeamBoardItem[] = cards
      .filter((c) => {
        const src = (c.evidence?.source || '').toLowerCase();
        return (
          c.status === 'needs-review' ||
          (src && src !== 'you' && !promiseRegex.test(c.title))
        );
      })
      .map((c) => ({
        task: c.title,
        owner: c.evidence?.source || 'Team',
        deadline: c.deadline || 'TBD',
        blocker:
          c.status === 'needs-review'
            ? 'Conflicting date needs confirmation'
            : 'None',
      }));

    const localCommitments: CommitmentItem[] = cards
      .filter((c) => {
        const src = (c.evidence?.source || '').toLowerCase();
        return (
          promiseRegex.test(c.title) ||
          promiseRegex.test(c.evidence?.quote || '') ||
          src === 'you'
        );
      })
      .map((c) => ({
        description: c.title,
        person_responsible: c.evidence?.source || 'You',
        status: c.status === 'completed' ? 'Completed' : 'Active',
        deadline: c.deadline || 'Unspecified',
      }));

    return { localBoard, localCommitments };
  };

  const load = async () => {
    setLoading(true);

    try {
      if (online) {
        const [bRes, cRes] = await Promise.all([
          fetchTeamBoard(),
          fetchCommitments(),
        ]);

        const fallback = buildLocalTeam();
        const boardItems = bRes.items as TeamBoardItem[] | undefined;
        const commitmentItems = cRes.commitments as
          | CommitmentItem[]
          | undefined;

        setBoard(boardItems?.length ? boardItems : fallback.localBoard);
        setCommitments(
          commitmentItems?.length ? commitmentItems : fallback.localCommitments
        );
      } else {
        const fallback = buildLocalTeam();
        setBoard(fallback.localBoard);
        setCommitments(fallback.localCommitments);
      }
    } catch {
      const fallback = buildLocalTeam();
      setBoard(fallback.localBoard);
      setCommitments(fallback.localCommitments);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={panelClass}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <SectionHeading
          icon={Users}
          eyebrow="Collaboration intelligence"
          title="Team Action Board"
          description="Track shared tasks, responsibilities and promises across conversations."
        />

        <button onClick={load} disabled={loading} className={primaryButton}>
          <ScanSearch size={14} className={loading ? 'animate-pulse' : ''} />
          {loading ? 'Scanning...' : 'Scan team'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 border-t border-[#f0eff3] p-4 sm:p-5 md:grid-cols-2">
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-semibold text-[#403d4d]">
                Team tasks
              </h3>
              <p className="mt-0.5 text-[10px] text-[#aaa7b2]">
                Assigned responsibilities
              </p>
            </div>

            <span className="rounded-full bg-[#f2efff] px-2.5 py-0.5 text-[10px] font-semibold text-[#7565c9]">
              {board.length}
            </span>
          </div>

          {board.length === 0 ? (
            <EmptyState
              icon={Users}
              message="No shared team tasks scanned yet."
            />
          ) : (
            <div className="space-y-2">
              {board.map((task, i) => (
                <div
                  key={i}
                  style={{ animationDelay: `${i * 60}ms` }}
                  className="rise rounded-xl border border-[#eeedf2] bg-white p-3 transition-all hover:border-[#dcd6ef] hover:bg-[#fdfcff]"
                >
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#f3f0ff] text-[#7565c9]">
                      <FileCheck2 size={13} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-semibold leading-snug text-[#403d4d]">
                        {task.task}
                      </h4>

                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[#9693a0]">
                        <span>Owner: {task.owner}</span>
                        <span>Due: {task.deadline || 'TBD'}</span>
                      </div>
                    </div>
                  </div>

                  {task.blocker && task.blocker !== 'None' && (
                    <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[10px] leading-relaxed text-rose-700">
                      <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                      {task.blocker}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-semibold text-[#403d4d]">
                Tracked promises
              </h3>
              <p className="mt-0.5 text-[10px] text-[#aaa7b2]">
                Commitments and follow-through
              </p>
            </div>

            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              {commitments.length}
            </span>
          </div>

          {commitments.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              message="No explicit commitments scanned yet."
            />
          ) : (
            <div className="space-y-2">
              {commitments.map((commitment, i) => (
                <div
                  key={i}
                  style={{ animationDelay: `${i * 60}ms` }}
                  className="rise rounded-xl border border-[#eeedf2] bg-white p-3 transition-all hover:border-[#dcd6ef] hover:bg-[#fdfcff]"
                >
                  <div className="flex items-start gap-2">
                    <div
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                        commitment.status === 'Completed'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-sky-50 text-sky-600'
                      }`}
                    >
                      <CheckCircle2 size={13} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-semibold leading-snug text-[#403d4d]">
                        {commitment.description}
                      </h4>

                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[#9693a0]">
                        <span>By: {commitment.person_responsible}</span>
                        <span>Due: {commitment.deadline || 'Unspecified'}</span>
                      </div>

                      <span
                        className={`mt-1.5 inline-flex rounded-md px-2 py-0.5 text-[9px] font-semibold ${
                          commitment.status === 'Completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-sky-50 text-sky-700'
                        }`}
                      >
                        {commitment.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export const PrivacyRedactorPanel: React.FC<{ online: boolean }> = ({
  online,
}) => {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<RedactionResult | null>(null);
  const [loading, setLoading] = useState(false);

  const localRedact = (raw: string): RedactionResult => {
    const detected: string[] = [];
    let out = raw;

    if (/[\w.-]+@[\w.-]+\.\w+/.test(out)) {
      detected.push('Email');
      out = out.replace(/[\w.-]+@[\w.-]+\.\w+/g, '[REDACTED_EMAIL]');
    }

    if (/(\+?\d[\d\s-]{8,}\d)/.test(out)) {
      detected.push('Phone Number');
      out = out.replace(/(\+?\d[\d\s-]{8,}\d)/g, '[REDACTED_PHONE]');
    }

    if (/\b\d{4,6}\b/.test(out)) {
      detected.push('OTP / PIN');
      out = out.replace(/\b\d{4,6}\b/g, '[REDACTED_CODE]');
    }

    return {
      redacted_text: out,
      detected_sensitive_items: detected,
      risk_level:
        detected.length >= 2
          ? 'high'
          : detected.length === 1
            ? 'medium'
            : 'low',
    };
  };

  const handleRedact = async () => {
    if (!input.trim()) return;

    setLoading(true);

    try {
      if (online) {
        const res = await redactText(input);
        setResult(res as RedactionResult);
      } else {
        setResult(localRedact(input));
      }
    } catch {
      setResult(localRedact(input));
    } finally {
      setLoading(false);
    }
  };

  const riskStyles: Record<string, string> = {
    high: 'bg-rose-50 text-rose-700 border-rose-100',
    medium: 'bg-amber-50 text-amber-700 border-amber-100',
    low: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  };

  const riskLevel = result?.risk_level?.toLowerCase() || 'low';

  return (
    <section className={panelClass}>
      <div className="p-4 sm:p-5">
        <SectionHeading
          icon={ShieldCheck}
          eyebrow="Data protection"
          title="Privacy & Redaction Assistant"
          description="Identify and mask sensitive information before sharing a message thread."
        />

        <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-[1fr_0.85fr]">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="privacy-input"
                className="text-xs font-semibold text-[#555261]"
              >
                Original message
              </label>

              <span className="text-[10px] text-[#aaa7b2]">
                {input.length} characters
              </span>
            </div>

            <textarea
              id="privacy-input"
              rows={5}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setResult(null);
              }}
              placeholder="Paste an email or chat snippet here to identify sensitive information..."
              className="w-full resize-y rounded-xl border border-[#e8e6ed] bg-[#fcfbfd] p-3 text-sm leading-relaxed text-[#494654] outline-none transition-all placeholder:text-[#b3b0bb] focus:border-[#bdb2e9] focus:bg-white focus:ring-4 focus:ring-[#7565c9]/[0.07]"
            />

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={handleRedact}
                disabled={loading || !input.trim()}
                className={primaryButton}
              >
                {loading ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <LockKeyhole size={14} />
                )}
                {loading ? 'Redacting...' : 'Redact sensitive info'}
              </button>

              <span className="flex items-center gap-1.5 text-[10px] text-[#aaa7b2]">
                <ShieldCheck size={12} />
                Privacy-first processing
              </span>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#555261]">
                Redaction results
              </span>

              {result && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                    riskStyles[riskLevel] || riskStyles.low
                  }`}
                >
                  {result.risk_level} risk
                </span>
              )}
            </div>

            {!result ? (
              <div className="flex min-h-[156px] flex-col items-center justify-center rounded-xl border border-dashed border-[#e5e2ec] bg-[#fcfbfd] px-4 py-4 text-center">
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#f1effb] text-[#8878cf]">
                  <ShieldCheck size={19} strokeWidth={1.7} />
                </div>
                <h3 className="text-xs font-semibold text-[#555261]">
                  Ready to protect your data
                </h3>
                <p className="mt-1 max-w-[220px] text-[11px] leading-relaxed text-[#a09daa]">
                  Your redacted message and detected sensitive information will appear here.
                </p>
              </div>
            ) : (
              <div className="rise min-h-[156px] rounded-xl border border-[#e9e7ef] bg-[#fcfbfd] p-3">
                <div className="mb-2 flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600" />
                  <span className="text-xs font-semibold text-[#454250]">
                    Analysis complete
                  </span>
                </div>

                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {result.detected_sensitive_items.length > 0 ? (
                    result.detected_sensitive_items.map((item, i) => (
                      <span
                        key={i}
                        className="rounded-md border border-[#e7e3f2] bg-white px-2 py-0.5 text-[10px] font-medium text-[#7565c9]"
                      >
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-emerald-700">
                      No sensitive information detected.
                    </span>
                  )}
                </div>

                <div className="rounded-lg border border-[#eceaf0] bg-white p-2.5">
                  <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[1.2px] text-[#a09daa]">
                    Sanitized output
                  </div>

                  <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[#555261]">
                    {result.redacted_text}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-3.5 flex items-start gap-2 border-t border-[#f0eff3] pt-3 text-[10px] leading-relaxed text-[#aaa7b2]">
          <LockKeyhole size={12} className="mt-0.5 shrink-0" />
          <p>
            Sensitive data detection helps reduce accidental exposure of
            personal information. Always review the output before sharing.
          </p>
        </div>
      </div>
    </section>
  );
};