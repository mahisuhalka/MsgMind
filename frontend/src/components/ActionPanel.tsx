import { useState } from 'react';
import { Check, ChevronDown, Clock, Eye, Flag, History, Pencil, Quote, RotateCcw } from 'lucide-react';
import type { ActionCard, Priority } from '@/types';
import { formatDateTime, priorityBadgeClasses } from '@/lib/ui';
import { priorityLabel } from '@/data';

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

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="px-5 pt-4 pb-3 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-900">Action Center</h2>
        <div className="mt-3 flex gap-1.5">
          {(
            [
              { key: 'pending' as Tab, label: 'Pending Actions', count: pending.length },
              { key: 'review' as Tab, label: 'Needs Review', count: review.length },
            ]
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                tab === t.key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
              {t.key === 'review' && t.count > 0 && (
                <span className="rounded-full px-1.5 text-[10px] leading-4 font-semibold bg-amber-400 text-amber-950">
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 space-y-3 max-h-[calc(100vh-220px)] overflow-y-auto">
        {shown.length === 0 && (
          <p className="text-sm text-slate-400 text-center py-10">
            {tab === 'pending' ? 'Nothing pending. Nice work!' : 'Nothing needs your review.'}
          </p>
        )}
        {shown.map((c) => (
          <ActionCardView key={c.id} card={c} {...props} />
        ))}

        {tab === 'pending' && props.completedCards.length > 0 && (
          <div className="pt-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">Completed</div>
            <div className="space-y-2">
              {props.completedCards.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 flex items-center justify-between gap-3 animate-[fadeUp_0.25s_ease-out]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-700 line-through truncate">{c.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Completed · {c.deadline}</div>
                  </div>
                  <button
                    onClick={() => props.onReopen(c.id)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reopen
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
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

  const isReview = card.status === 'needs-review';

  return (
    <article
      className={`rounded-xl border p-4 transition-shadow hover:shadow-md ${
        isReview ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900 leading-snug">{card.title}</h3>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${priorityBadgeClasses(card.priority)}`}>
          {priorityLabel(card.priority)}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" />
          Deadline: <span className="font-medium text-slate-700">{card.deadline}</span>
        </span>
        <span className={`inline-flex items-center gap-1 font-medium ${isReview ? 'text-amber-600' : 'text-sky-600'}`}>
          {isReview ? <Flag className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
          {isReview ? 'Needs Review' : 'Pending'}
        </span>
      </div>

      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          <Quote className="w-3 h-3" />
          Evidence — {card.evidence.source}
        </div>
        <p className="mt-1 text-xs text-slate-700 italic leading-relaxed">“{card.evidence.quote}”</p>
      </div>

      {isReview && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
          <div className="text-[11px] font-semibold text-amber-800">Conflicting dates detected</div>
          {resolving ? (
            <div className="mt-2 flex flex-col gap-2">
              <input
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                placeholder="e.g. Wed, 2:00 PM"
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    if (newDeadline.trim()) {
                      onResolve(card.id, card.priority, newDeadline.trim());
                      setResolving(false);
                    }
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 transition-colors"
                >
                  Confirm deadline
                </button>
                <button
                  onClick={() => setResolving(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setResolving(true)}
              className="mt-2 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 transition-colors"
            >
              Resolve deadline
            </button>
          )}
        </div>
      )}

      <div className="mt-3">
        <button
          onClick={() => setHistoryOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-700 transition-colors"
        >
          <History className="w-3.5 h-3.5" />
          Update History ({card.history.length})
          <ChevronDown className={`w-3 h-3 transition-transform ${historyOpen ? 'rotate-180' : ''}`} />
        </button>
        {historyOpen && (
          <ul className="mt-2 space-y-1.5 border-l-2 border-slate-200 pl-3 animate-[fadeUp_0.15s_ease-out]">
            {[...card.history].reverse().map((h, i) => (
              <li key={i} className="text-[11px] text-slate-500 leading-relaxed">
                <span className="font-medium text-slate-600">{formatDateTime(h.timestamp)}</span> — {h.entry}
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 animate-[fadeUp_0.15s_ease-out]">
          <label className="block text-[11px] font-medium text-slate-500">
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </label>
          <label className="block text-[11px] font-medium text-slate-500">
            Deadline
            <input
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => {
                onEdit(card.id, title.trim() || card.title, deadline.trim() || card.deadline);
                setEditing(false);
              }}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 transition-colors"
            >
              Save
            </button>
            <button
              onClick={() => {
                setTitle(card.title);
                setDeadline(card.deadline);
                setEditing(false);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        <button
          onClick={() => onComplete(card)}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          Mark Complete
        </button>
        <button
          onClick={() => setEditing((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
          Edit
        </button>
        <button
          onClick={() => onViewThread(card.threadId)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
        >
          <Eye className="w-3.5 h-3.5" />
          View Thread
        </button>
      </div>
    </article>
  );
}
