import { useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Eye,
  Flag,
  History,
  MessageSquareReply,
  Pencil,
  Quote,
  RotateCcw,
  Sparkles,
  ClipboardCheck,
  ListTodo,
} from 'lucide-react';

import type { ActionCard, Priority } from '@/types';
import { formatDateTime, priorityBadgeClasses } from '@/lib/ui';
import { priorityLabel } from '@/data';
import { fetchDraftReplies, planSmartReminder } from '@/lib/api';
import { AnimatePresence, motion } from 'framer-motion';
import { spotlightMove } from '@/components/Motion';

type Tab = 'pending' | 'review';

interface Props {
  activeCards: ActionCard[];
  completedCards: ActionCard[];
  onComplete: (card: ActionCard) => void;
  onReopen: (id: string) => void;
  onEdit: (id: string, title: string, deadline: string) => void;
  onResolve: (id: string, priority: Priority, deadline: string) => void;
  onViewThread: (threadId: string) => void;
}

export function ActionPanel(props: Props) {
  const [tab, setTab] = useState<Tab>('pending');

  const pending = props.activeCards.filter((c) => c.status === 'pending');
  const review = props.activeCards.filter((c) => c.status === 'needs-review');
  const shown = tab === 'pending' ? pending : review;

  const tabs = [
    { key: 'pending' as Tab, label: 'Pending', count: pending.length },
    { key: 'review' as Tab, label: 'Needs review', count: review.length },
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_24px_rgba(30,30,60,0.035)]">

      {/* Header */}
      <div className="border-b border-slate-100 px-5 pb-4 pt-5 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-100 bg-violet-50 text-violet-600">
              <ClipboardCheck size={19} strokeWidth={1.8} />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">
                  Action center
                </h2>
                <Sparkles size={14} className="text-violet-400" />
              </div>

              <p className="mt-0.5 text-xs text-slate-400">
                Stay on top of what needs your attention
              </p>
            </div>
          </div>

          <span className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold tabular-nums text-slate-600">
            {props.activeCards.length} active
          </span>
        </div>

        {/* Tabs */}
        <div className="mt-5 flex gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`relative flex items-center gap-2 overflow-hidden rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors duration-200 ${
                tab === t.key
                  ? 'border-slate-800 text-white'
                  : 'border-transparent bg-slate-50 text-slate-500 hover:border-slate-200 hover:bg-white hover:text-slate-800'
              }`}
            >
              {tab === t.key && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-lg bg-slate-800"
                  transition={{
                    type: 'spring',
                    stiffness: 420,
                    damping: 34,
                  }}
                />
              )}

              <span className="relative z-10">{t.label}</span>

              <span
                className={`relative z-10 min-w-[20px] rounded-md px-1.5 py-0.5 text-center text-[10px] font-semibold tabular-nums ${
                  tab === t.key
                    ? 'bg-white/15 text-white'
                    : t.key === 'review' && t.count > 0
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-slate-200/70 text-slate-500'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Action list */}
      <div className="max-h-[calc(100vh-220px)] space-y-3 overflow-y-auto bg-[#fafafd]/70 p-4 sm:p-5">

        {shown.length === 0 && (
          <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-5 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              {tab === 'pending' ? (
                <Check size={23} strokeWidth={1.8} />
              ) : (
                <ClipboardCheck size={22} strokeWidth={1.8} />
              )}
            </div>

            <p className="text-sm font-semibold text-slate-700">
              {tab === 'pending'
                ? 'Nothing pending. Nice work!'
                : 'Nothing needs your review.'}
            </p>

            <p className="mt-1 max-w-[230px] text-xs leading-relaxed text-slate-400">
              {tab === 'pending'
                ? 'You are all caught up on your pending actions.'
                : 'No conflicting information needs your attention right now.'}
            </p>
          </div>
        )}

        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((card, i) => (
            <motion.div
              key={card.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: {
                  type: 'spring',
                  stiffness: 340,
                  damping: 30,
                  delay: Math.min(i, 6) * 0.05,
                },
              }}
              exit={{
                opacity: 0,
                x: 96,
                scale: 0.94,
                transition: { duration: 0.28 },
              }}
              transition={{
                type: 'spring',
                stiffness: 340,
                damping: 34,
              }}
            >
              <ActionCardView card={card} {...props} />
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Completed section */}
        {tab === 'pending' && props.completedCards.length > 0 && (
          <div className="pt-3">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-400">
                  Completed
                </span>
              </div>

              <span className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
                {props.completedCards.length} done
              </span>
            </div>

            <div className="space-y-2">
              {props.completedCards.map((card) => (
                <div
                  key={card.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-emerald-100/80 bg-emerald-50/40 px-4 py-3 animate-[fadeUp_0.25s_ease-out]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100/70 text-emerald-700">
                      <Check size={15} />
                    </div>

                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-slate-600 line-through">
                        {card.title}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Completed · {card.deadline}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => props.onReopen(card.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-500 transition-all hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                  >
                    <RotateCcw size={12} />
                    Reopen
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-slate-100 bg-white px-5 py-3">
        <span className="text-[10px] text-slate-400">
          {pending.length} pending · {review.length} need review
        </span>

        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600">
          Smart action tracking
          <Sparkles size={11} />
        </span>
      </div>
    </section>
  );
}

function ActionCardView({
  card,
  onComplete,
  onEdit,
  onResolve,
  onViewThread,
}: Props & { card: ActionCard }) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(card.title);
  const [deadline, setDeadline] = useState(card.deadline);
  const [resolving, setResolving] = useState(false);
  const [newDeadline, setNewDeadline] = useState('');

  const [activeTool, setActiveTool] = useState<
    'none' | 'reply' | 'reminder'
  >('none');

  const [toolLoading, setToolLoading] = useState(false);

  const [drafts, setDrafts] = useState<
    { option_type: string; draft_text: string }[]
  >([]);

  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const [reminder, setReminder] = useState<{
    reminder_time: string;
    reminder_type: string;
    reminder_message: string;
    reason_for_timing: string;
    priority_level: string;
  } | null>(null);

  const isReview = card.status === 'needs-review';

  async function handleToggleReply() {
    if (activeTool === 'reply') {
      setActiveTool('none');
      return;
    }

    setActiveTool('reply');

    if (drafts.length > 0) return;

    setToolLoading(true);

    try {
      const res = await fetchDraftReplies(card.id);
      setDrafts(res.options || []);
    } catch {
      setDrafts([
        {
          option_type: 'confirm',
          draft_text: `Got it, thanks! I will handle "${card.title}" before ${card.deadline || 'the deadline'}.`,
        },
        {
          option_type: 'request_change',
          draft_text: `Thanks for the update. Would it be possible to shift "${card.title}" to [preferred time]?`,
        },
        {
          option_type: 'clarify',
          draft_text: `Quick check on "${card.title}" — could you confirm the exact requirements and submission format?`,
        },
      ]);
    } finally {
      setToolLoading(false);
    }
  }

  async function handleToggleReminder() {
    if (activeTool === 'reminder') {
      setActiveTool('none');
      return;
    }

    setActiveTool('reminder');

    if (reminder) return;

    setToolLoading(true);

    try {
      const res = await planSmartReminder(card.threadId);
      setReminder(res);
    } catch {
      setReminder({
        reminder_time: '2 hours before deadline',
        reminder_type: 'preparation',
        reminder_message: `Upcoming: ${card.title} (${card.deadline || 'check timing'})`,
        reason_for_timing: 'Standard preparation buffer prior to due time',
        priority_level: card.priority === 'urgent' ? 'high' : 'normal',
      });
    } finally {
      setToolLoading(false);
    }
  }

  function copyDraft(text: string, idx: number) {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1800);
  }

  return (
    <article
      onMouseMove={spotlightMove}
      className={`spot relative overflow-hidden rounded-xl border p-4 transition-all duration-200 hover:-translate-y-[1px] hover:shadow-[0_8px_24px_rgba(30,30,60,0.055)] ${
        isReview
          ? 'border-amber-200 bg-amber-50/40'
          : card.priority === 'urgent'
            ? 'urgent-pulse border-rose-200 bg-white'
            : 'border-slate-200/80 bg-white'
      }`}
    >
      {/* Card heading */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-1.5">
            {isReview ? (
              <Flag size={12} className="text-amber-600" />
            ) : (
              <ListTodo size={12} className="text-violet-500" />
            )}

            <span className="text-[9px] font-semibold uppercase tracking-[0.13em] text-slate-400">
              {isReview ? 'Requires attention' : 'Action item'}
            </span>
          </div>

          <h3 className="text-[13px] font-semibold leading-relaxed tracking-tight text-slate-800">
            {card.title}
          </h3>
        </div>

        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${priorityBadgeClasses(card.priority)}`}
        >
          {priorityLabel(card.priority)}
        </span>
      </div>

      {/* Deadline and status */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
          <Clock size={13} className="text-slate-400" />
          Deadline:
          <span className="font-semibold text-slate-700">
            {card.deadline}
          </span>
        </span>

        <span
          className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${
            isReview ? 'text-amber-600' : 'text-violet-600'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isReview ? 'bg-amber-500' : 'bg-violet-500'
            }`}
          />
          {isReview ? 'Needs review' : 'Pending'}
        </span>
      </div>

      {/* Evidence */}
      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
        <div className="flex items-center gap-1.5">
          <Quote size={12} className="text-violet-500" />

          <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Evidence · {card.evidence.source}
          </span>
        </div>

        <p className="mt-2 text-xs italic leading-relaxed text-slate-600">
          “{card.evidence.quote}”
        </p>
      </div>

      {/* Deadline conflict resolution */}
      {isReview && (
        <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 p-3">
          <div className="flex items-center gap-2">
            <Flag size={13} className="text-amber-600" />

            <span className="text-[11px] font-semibold text-amber-800">
              Conflicting dates detected
            </span>
          </div>

          {resolving ? (
            <div className="mt-3 flex flex-col gap-2">
              <input
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                placeholder="e.g. Wed, 2:00 PM"
                className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none transition-all placeholder:text-slate-300 focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (newDeadline.trim()) {
                      onResolve(
                        card.id,
                        card.priority,
                        newDeadline.trim()
                      );
                      setResolving(false);
                    }
                  }}
                  className="rounded-lg bg-slate-800 px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-slate-700"
                >
                  Confirm deadline
                </button>

                <button
                  type="button"
                  onClick={() => setResolving(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setResolving(true)}
              className="mt-3 rounded-lg bg-slate-800 px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-slate-700"
            >
              Resolve deadline
            </button>
          )}
        </div>
      )}

      {/* Update history */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setHistoryOpen((v) => !v)}
          aria-expanded={historyOpen}
          className="inline-flex items-center gap-1.5 rounded-lg py-1 text-[11px] font-medium text-slate-400 transition-colors hover:text-violet-600"
        >
          <History size={13} />

          Update history ({card.history.length})

          <ChevronDown
            size={12}
            className={`transition-transform duration-200 ${
              historyOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {historyOpen && (
          <ul className="mt-3 space-y-3 border-l-2 border-violet-100 pl-3 animate-[fadeUp_0.15s_ease-out]">
            {[...card.history].reverse().map((h, i) => (
              <li
                key={i}
                className="relative text-[11px] leading-relaxed text-slate-500"
              >
                <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full border-2 border-violet-300 bg-white" />

                <span className="font-semibold text-slate-600">
                  {formatDateTime(h.timestamp)}
                </span>

                <span className="text-slate-400"> — </span>
                {h.entry}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Edit form */}
      {editing && (
        <div className="mt-4 space-y-3 rounded-xl border border-violet-100 bg-violet-50/40 p-3 animate-[fadeUp_0.15s_ease-out]">
          <div className="flex items-center gap-2">
            <Pencil size={13} className="text-violet-600" />

            <span className="text-[11px] font-semibold text-slate-700">
              Edit action
            </span>
          </div>

          <label className="block text-[11px] font-medium text-slate-500">
            Title

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition-all focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
            />
          </label>

          <label className="block text-[11px] font-medium text-slate-500">
            Deadline

            <input
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none transition-all focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onEdit(
                  card.id,
                  title.trim() || card.title,
                  deadline.trim() || card.deadline
                );
                setEditing(false);
              }}
              className="rounded-lg bg-slate-800 px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-slate-700"
            >
              Save changes
            </button>

            <button
              type="button"
              onClick={() => {
                setTitle(card.title);
                setDeadline(card.deadline);
                setEditing(false);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Suggested replies */}
      {activeTool === 'reply' && (
        <div className="mt-4 space-y-3 rounded-xl border border-violet-100 bg-violet-50/40 p-3 animate-[fadeUp_0.15s_ease-out]">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
              <MessageSquareReply size={14} />
            </div>

            <div>
              <p className="text-[11px] font-semibold text-slate-800">
                Suggested replies
              </p>
              <p className="text-[10px] text-slate-400">
                AI-generated response options
              </p>
            </div>
          </div>

          {toolLoading ? (
            <div className="flex items-center gap-2 rounded-lg border border-violet-100 bg-white p-3 text-xs text-violet-600">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-violet-200 border-t-violet-600" />
              Drafting responses...
            </div>
          ) : (
            drafts.map((d, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-violet-100/80 bg-white p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-violet-600">
                    {d.option_type.replace('_', ' ')}
                  </span>

                  <button
                    type="button"
                    onClick={() => copyDraft(d.draft_text, idx)}
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-semibold text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-700"
                  >
                    <Copy size={11} />

                    {copiedIdx === idx ? 'Copied!' : 'Copy'}
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-slate-600">
                  {d.draft_text}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Smart reminder */}
      {activeTool === 'reminder' && (
        <div className="mt-4 space-y-3 rounded-xl border border-sky-100 bg-sky-50/50 p-3 animate-[fadeUp_0.15s_ease-out]">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <Bell size={14} />
            </div>

            <div>
              <p className="text-[11px] font-semibold text-slate-800">
                Smart reminder plan
              </p>
              <p className="text-[10px] text-slate-400">
                Suggested timing and alert
              </p>
            </div>
          </div>

          {toolLoading || !reminder ? (
            <div className="flex items-center gap-2 rounded-lg border border-sky-100 bg-white p-3 text-xs text-sky-600">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-sky-200 border-t-sky-600" />
              Calculating optimal reminder...
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-sky-100 bg-white p-3 text-xs">
              <div className="text-slate-700">
                <span className="font-semibold text-slate-500">
                  When:
                </span>{' '}
                {reminder.reminder_time} ({reminder.reminder_type})
              </div>

              <div className="text-slate-700">
                <span className="font-semibold text-slate-500">
                  Alert:
                </span>{' '}
                “{reminder.reminder_message}”
              </div>

              <div className="border-t border-slate-100 pt-2 text-[10px] leading-relaxed text-slate-400">
                Reason: {reminder.reason_for_timing}
                <br />
                Priority: {reminder.priority_level}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onComplete(card)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-semibold text-white shadow-sm shadow-emerald-600/10 transition-all hover:-translate-y-0.5 hover:bg-emerald-500"
        >
          <Check size={13} />
          Complete
        </button>

        <button
          type="button"
          onClick={handleToggleReply}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-medium transition-all ${
            activeTool === 'reply'
              ? 'border-violet-200 bg-violet-50 text-violet-700'
              : 'border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700'
          }`}
        >
          <MessageSquareReply size={13} />
          Draft reply
        </button>

        <button
          type="button"
          onClick={handleToggleReminder}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-medium transition-all ${
            activeTool === 'reminder'
              ? 'border-sky-200 bg-sky-50 text-sky-700'
              : 'border-slate-200 bg-white text-slate-500 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700'
          }`}
        >
          <Bell size={13} />
          Reminder
        </button>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-500 transition-all hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
        >
          <Pencil size={13} />
          Edit
        </button>

        <button
          type="button"
          onClick={() => onViewThread(card.threadId)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-500 transition-all hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
        >
          <Eye size={13} />
          View thread
        </button>
      </div>
    </article>
  );
}