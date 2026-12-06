import { useState } from 'react';
import { Bell, Check, ChevronDown, Clock, Copy, History, MessageSquareReply, MessagesSquare, Pencil, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ActionCard, Priority } from '@/types';
import { formatDateTime, priorityBadgeClasses } from '@/lib/ui';
import { priorityLabel } from '@/data';
import { fetchDraftReplies, planSmartReminder } from '@/lib/api';

type Tab = 'pending' | 'review' | 'done';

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
  const shown = tab === 'pending' ? pending : tab === 'review' ? review : [];
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'pending', label: 'Pending', count: pending.length },
    { key: 'review', label: 'Needs review', count: review.length },
    { key: 'done', label: 'Done', count: props.completedCards.length },
  ];

  return (
    <section>
      <div className="surface p-4">
        <h2 className="text-lg font-bold">Action center</h2>
        <div className="mt-3 flex gap-1 rounded-lg bg-canvas p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-pressed={tab === t.key}
              className={`flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.key ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
              <span className={`ml-1.5 tabular-nums ${t.key === 'review' && t.count > 0 ? 'rounded-full bg-marker px-1.5 text-ink' : 'text-ink-muted'}`}>
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-3 lg:max-h-[720px] lg:overflow-y-auto">
        {tab !== 'done' && shown.length === 0 && (
          <p className="surface px-4 py-10 text-center text-sm text-ink-muted">
            {tab === 'pending' ? 'Nothing pending. New commitments will show up here.' : 'No unclear deadlines to check.'}
          </p>
        )}
        {tab !== 'done' && (
          <AnimatePresence mode="popLayout" initial={false}>
            {shown.map((c) => (
              <motion.div key={c.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 48 }}>
                <ActionCardView card={c} {...props} />
              </motion.div>
            ))}
          </AnimatePresence>
        )}

        {tab === 'done' && props.completedCards.length === 0 && (
          <p className="surface px-4 py-10 text-center text-sm text-ink-muted">Completed actions will be listed here.</p>
        )}
        {tab === 'done' &&
          props.completedCards.map((c) => (
            <div key={c.id} className="surface flex items-center gap-3 px-4 py-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-done-tint text-done">
                <Check className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-ink-muted line-through">{c.title}</div>
                <div className="text-xs text-ink-muted">{c.deadline}</div>
              </div>
              <button onClick={() => props.onReopen(c.id)} className="btn btn-sm btn-secondary">
                <RotateCcw className="h-3.5 w-3.5" />
                Reopen
              </button>
            </div>
          ))}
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

  // Draft Reply & Reminder Plan states
  const [activeTool, setActiveTool] = useState<'none' | 'reply' | 'reminder'>('none');
  const [toolLoading, setToolLoading] = useState(false);
  const [drafts, setDrafts] = useState<{ option_type: string; draft_text: string }[]>([]);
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
      // Offline fallback if backend is disconnected
      setDrafts([
        { option_type: 'confirm', draft_text: `Got it, thanks! I will handle "${card.title}" before ${card.deadline || 'the deadline'}.` },
        { option_type: 'request_change', draft_text: `Thanks for the update. Would it be possible to shift "${card.title}" to [preferred time]?` },
        { option_type: 'clarify', draft_text: `Quick check on "${card.title}" — could you confirm the exact requirements and submission format?` },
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
    <article className={`surface p-4 ${isReview ? 'border-amber-300' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold leading-snug">{card.title}</h3>
        <span className={`chip shrink-0 ${priorityBadgeClasses(card.priority)}`}>{priorityLabel(card.priority)}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-muted">
        <Clock className="h-4 w-4" />
        Due <span className="font-semibold text-ink">{card.deadline}</span>
      </div>

      <figure className="mt-3">
        <blockquote className="text-sm leading-7">
          <span className="evidence-mark">“{card.evidence.quote}”</span>
        </blockquote>
        <figcaption className="mt-1 text-xs text-ink-muted">From {card.evidence.source}</figcaption>
      </figure>

      {isReview && (
        <div className="mt-3 rounded-lg bg-important-tint p-3">
          <div className="text-sm font-semibold text-important">This deadline needs your confirmation</div>
          {resolving ? (
            <form
              className="mt-2 flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (newDeadline.trim()) {
                  onResolve(card.id, card.priority, newDeadline.trim());
                  setResolving(false);
                }
              }}
            >
              <input autoFocus value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} placeholder="e.g. Wed, 2:00 PM" aria-label="Confirmed deadline" className="field" />
              <button type="submit" disabled={!newDeadline.trim()} className="btn btn-sm btn-primary">Confirm deadline</button>
              <button type="button" onClick={() => setResolving(false)} className="btn btn-sm btn-secondary">Cancel</button>
            </form>
          ) : (
            <button onClick={() => setResolving(true)} className="btn btn-sm btn-primary mt-2">Set the deadline</button>
          )}
        </div>
      )}

      {editing && (
        <div className="mt-3 space-y-2 rounded-lg bg-canvas p-3">
          <label className="block text-xs font-semibold text-ink-muted">
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="field mt-1" />
          </label>
          <label className="block text-xs font-semibold text-ink-muted">
            Deadline
            <input value={deadline} onChange={(e) => setDeadline(e.target.value)} className="field mt-1" />
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => {
                onEdit(card.id, title.trim() || card.title, deadline.trim() || card.deadline);
                setEditing(false);
              }}
              className="btn btn-sm btn-primary"
            >
              Save changes
            </button>
            <button onClick={() => setEditing(false)} className="btn btn-sm btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {activeTool === 'reply' && (
        <div className="mt-3 space-y-2 rounded-lg bg-brand-tint p-3">
          <div className="text-sm font-semibold">Suggested replies</div>
          {toolLoading ? (
            <div className="skeleton h-16" aria-label="Drafting replies" />
          ) : (
            drafts.map((d, idx) => (
              <div key={idx} className="rounded-lg bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold capitalize text-brand">{d.option_type.replace(/_/g, ' ')}</span>
                  <button onClick={() => copyDraft(d.draft_text, idx)} className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-brand">
                    <Copy className="h-3.5 w-3.5" />
                    {copiedIdx === idx ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">{d.draft_text}</p>
              </div>
            ))
          )}
        </div>
      )}

      {activeTool === 'reminder' && (
        <div className="mt-3 rounded-lg bg-brand-tint p-3 text-sm">
          <div className="font-semibold">Reminder plan</div>
          {toolLoading || !reminder ? (
            <div className="skeleton mt-2 h-12" aria-label="Planning reminder" />
          ) : (
            <>
              <p className="mt-1">{reminder.reminder_time} ({reminder.reminder_type})</p>
              <p className="mt-1 text-ink-soft">“{reminder.reminder_message}”</p>
              <p className="mt-1 text-xs text-ink-muted">{reminder.reason_for_timing}. Priority: {reminder.priority_level}.</p>
            </>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
        <button onClick={() => onComplete(card)} className="btn btn-sm btn-primary">
          <Check className="h-3.5 w-3.5" />
          Mark complete
        </button>
        <button onClick={handleToggleReply} aria-expanded={activeTool === 'reply'} className="btn btn-sm btn-secondary">
          <MessageSquareReply className="h-3.5 w-3.5" />
          Draft reply
        </button>
        <div className="ml-auto flex">
          {[
            { label: 'Plan reminder', icon: Bell, run: handleToggleReminder },
            { label: 'Edit', icon: Pencil, run: () => { setTitle(card.title); setDeadline(card.deadline); setEditing((v) => !v); } },
            { label: 'View thread', icon: MessagesSquare, run: () => onViewThread(card.threadId) },
          ].map(({ label, icon: Icon, run }) => (
            <button key={label} onClick={run} aria-label={label} title={label} className="btn btn-quiet px-2 py-1.5">
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <button onClick={() => setHistoryOpen((v) => !v)} aria-expanded={historyOpen} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink">
        <History className="h-3.5 w-3.5" />
        History ({card.history.length})
        <ChevronDown className={`h-3 w-3 transition-transform ${historyOpen ? 'rotate-180' : ''}`} />
      </button>
      {historyOpen && (
        <ul className="mt-2 space-y-2 border-l-2 border-line pl-3">
          {[...card.history].reverse().map((h, i) => (
            <li key={i} className="text-xs leading-relaxed text-ink-soft">
              <span className="block font-semibold text-ink-muted">{formatDateTime(h.timestamp)}</span>
              {h.entry}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
