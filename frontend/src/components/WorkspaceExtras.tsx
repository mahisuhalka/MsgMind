import React, { useState } from 'react';
import { Copy, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import type { ActionCard, Message } from '@/types';
import {
  fetchDailyBriefing,
  fetchConsolidatedTimeline,
  fetchTeamBoard,
  fetchCommitments,
  redactText,
} from '@/lib/api';

interface ExtrasProps {
  online: boolean;
  messages?: Message[];
  cards?: ActionCard[];
}

export const DailyBriefingBanner: React.FC<ExtrasProps> = ({ online, messages = [], cards = [] }) => {
  const [briefing, setBriefing] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const buildLocalBriefing = () => {
    const urgentMsgs = messages.filter((m) => m.priority === 'urgent').map((m) => `${m.sender}: ${m.text.slice(0, 75)}...`);
    const pendingCards = cards.filter((c) => c.status === 'pending').map((c) => `${c.title} (${c.deadline})`);
    const reviewCards = cards.filter((c) => c.status === 'needs-review').map((c) => `Review: ${c.title} (${c.deadline})`);
    return {
      top_three_priorities: [...urgentMsgs, ...pendingCards].slice(0, 3),
      due_today: pendingCards.slice(0, 3),
      due_tomorrow: [],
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
        setBriefing(res);
      } else {
        setBriefing(buildLocalBriefing());
      }
    } catch {
      setBriefing(buildLocalBriefing());
    } finally {
      setLoading(false);
    }
  };

  const columns = briefing
    ? [
        { title: 'Top priorities', dot: 'bg-urgent', items: briefing.top_three_priorities || [], empty: 'No urgent items right now.' },
        { title: 'Due today and tomorrow', dot: 'bg-amber-400', items: [...(briefing.due_today || []), ...(briefing.due_tomorrow || [])], empty: 'Nothing due.' },
        { title: 'Waiting and blocked', dot: 'bg-brand', items: [...(briefing.awaiting_user_response || []), ...(briefing.waiting_on_others || [])], empty: 'All threads up to date.' },
      ]
    : [];

  return (
    <section className="surface p-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-marker">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold leading-tight">Daily briefing</h2>
            <p className="text-sm text-ink-muted">Your priorities, due dates and blockers in one view.</p>
          </div>
        </div>
        <button onClick={open ? () => setOpen(false) : loadBriefing} className="btn btn-secondary">
          {open ? 'Hide briefing' : 'Show today’s briefing'}
        </button>
      </div>

      {open && (
        <div className="mt-4 border-t border-line pt-4">
          {loading ? (
            <div className="grid gap-3 md:grid-cols-3" aria-label="Preparing briefing">
              {[0, 1, 2].map((n) => <div key={n} className="skeleton h-24" />)}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-3">
              {columns.map((col) => (
                <div key={col.title}>
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                    {col.title}
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-soft">
                    {col.items.length === 0 && <li className="text-ink-muted">{col.empty}</li>}
                    {col.items.map((t: string, i: number) => <li key={i} className="rounded-lg bg-canvas px-3 py-2">{t}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

function PanelHead({ title, text, action }: { title: string; text: string; action: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-sm text-ink-muted">{text}</p>
      </div>
      {action}
    </div>
  );
}

export const MasterTimelinePanel: React.FC<ExtrasProps> = ({ online, cards = [] }) => {
  const [remote, setItems] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);

  const buildLocalTimeline = () =>
    cards.map((c) => ({
      event_or_task: c.title,
      date_time: c.deadline,
      item_type: c.status === 'completed' ? 'Completed' : 'Deadline',
      owner: c.evidence.source || 'You',
      confidence: c.status === 'needs-review' ? 'Low (Ambiguous)' : 'High',
      has_conflict: c.status === 'needs-review',
      conflict_note: c.status === 'needs-review' ? 'Conflicting dates detected in message thread' : '',
    }));

  const load = async () => {
    setLoading(true);
    try {
      if (online) {
        const res = await fetchConsolidatedTimeline();
        setItems(res.timeline?.length ? res.timeline : buildLocalTimeline());
      } else {
        setItems(buildLocalTimeline());
      }
    } catch {
      setItems(buildLocalTimeline());
    } finally {
      setLoading(false);
    }
  };

  const items = remote ?? buildLocalTimeline();

  return (
    <section className="surface p-5 sm:p-6">
      <PanelHead
        title="All dates and deadlines"
        text={remote ? 'Extracted from your messages.' : 'Built from your current action cards.'}
        action={
          <button onClick={load} disabled={loading} className="btn btn-primary">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Refreshing…' : 'Refresh timeline'}
          </button>
        }
      />
      {items.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink-muted">No dates yet. Sync or import messages to fill the timeline.</p>
      ) : (
        <ol className="mt-6 ml-2 border-l-2 border-line">
          {items.map((item, idx) => (
            <li key={idx} className="relative pb-6 pl-6 last:pb-0">
              <span className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-4 border-white ${item.has_conflict ? 'bg-amber-400' : item.item_type === 'Completed' ? 'bg-done' : 'bg-brand'}`} />
              <div className="text-sm font-semibold text-brand">{item.date_time}</div>
              <h3 className="mt-0.5 text-base font-semibold">{item.event_or_task}</h3>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="chip bg-canvas text-ink-soft">{item.item_type}</span>
                <span className="chip bg-canvas text-ink-soft">{item.owner}</span>
                <span className="chip bg-canvas text-ink-soft">Confidence: {item.confidence}</span>
              </div>
              {item.has_conflict && <p className="mt-2 rounded-lg bg-important-tint px-3 py-2 text-sm text-important">{item.conflict_note}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

export const TeamCommitmentsPanel: React.FC<ExtrasProps> = ({ online, cards = [] }) => {
  const [remoteBoard, setBoard] = useState<any[] | null>(null);
  const [remoteCommitments, setCommitments] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);

  const buildLocalTeam = () => {
    const localBoard = cards.map((c) => ({
      task: c.title,
      owner: c.evidence.source || 'You',
      deadline: c.deadline,
      blocker: c.status === 'needs-review' ? 'Conflicting date needs confirmation' : 'None',
    }));
    const localCommitments = cards.map((c) => ({
      description: c.title,
      person_responsible: 'You',
      status: c.status === 'completed' ? 'Completed' : 'Active',
      deadline: c.deadline,
    }));
    return { localBoard, localCommitments };
  };

  const load = async () => {
    setLoading(true);
    try {
      if (online) {
        const [bRes, cRes] = await Promise.all([fetchTeamBoard(), fetchCommitments()]);
        const fallback = buildLocalTeam();
        setBoard(bRes.items?.length ? bRes.items : fallback.localBoard);
        setCommitments(cRes.commitments?.length ? cRes.commitments : fallback.localCommitments);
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

  const local = buildLocalTeam();
  const board = remoteBoard ?? local.localBoard;
  const commitments = remoteCommitments ?? local.localCommitments;

  return (
    <div className="space-y-5">
      <section className="surface p-5 sm:px-6">
        <PanelHead
          title="Team board"
          text={remoteBoard ? 'Scanned from your messages.' : 'Built from your current action cards.'}
          action={
            <button onClick={load} disabled={loading} className="btn btn-primary">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Scanning…' : 'Scan messages'}
            </button>
          }
        />
      </section>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <section>
          <h3 className="mb-3 text-base font-semibold">Team tasks ({board.length})</h3>
          <div className="space-y-3">
            {board.length === 0 && <p className="surface p-6 text-sm text-ink-muted">No team tasks found.</p>}
            {board.map((t, i) => (
              <article key={i} className="surface p-4">
                <div className="text-sm font-semibold">{t.task}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip bg-brand-tint text-brand">{t.owner}</span>
                  <span className="chip bg-canvas text-ink-soft">Due {t.deadline || 'not set'}</span>
                </div>
                {t.blocker && t.blocker !== 'None' && <p className="mt-2 rounded-lg bg-urgent-tint px-3 py-2 text-xs font-semibold text-urgent">Blocked: {t.blocker}</p>}
              </article>
            ))}
          </div>
        </section>
        <section>
          <h3 className="mb-3 text-base font-semibold">Promises tracked ({commitments.length})</h3>
          <div className="space-y-3">
            {commitments.length === 0 && <p className="surface p-6 text-sm text-ink-muted">No promises found.</p>}
            {commitments.map((c, i) => (
              <article key={i} className="surface p-4">
                <div className="text-sm font-semibold">{c.description}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip bg-brand-tint text-brand">{c.person_responsible}</span>
                  <span className={`chip ${c.status === 'Completed' ? 'bg-done-tint text-done' : 'bg-canvas text-ink-soft'}`}>{c.status}</span>
                  <span className="chip bg-canvas text-ink-soft">Due {c.deadline || 'not set'}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export const PrivacyRedactorPanel: React.FC<{ online: boolean }> = ({ online }) => {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const localRedact = (raw: string) => {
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
      risk_level: detected.length >= 2 ? 'high' : detected.length === 1 ? 'medium' : 'low',
    };
  };

  const handleRedact = async () => {
    if (!input.trim()) return;
    setLoading(true);
    try {
      if (online) {
        const res = await redactText(input);
        setResult(res);
      } else {
        setResult(localRedact(input));
      }
    } catch {
      setResult(localRedact(input));
    } finally {
      setLoading(false);
    }
  };

  const sample = 'Hi, mail me at riya.sharma@example.com or call 98765 43210. The OTP is 482913.';

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="surface p-5 sm:p-6">
        <PanelHead
          title="Original text"
          text="Paste an email or chat before you share it."
          action={<button onClick={() => { setInput(sample); setResult(null); }} className="btn btn-sm btn-quiet">Use sample text</button>}
        />
        <textarea rows={9} value={input} onChange={(e) => { setInput(e.target.value); setResult(null); }} placeholder="Paste text here" aria-label="Text to redact" className="field mt-4 leading-relaxed" />
        <button onClick={handleRedact} disabled={loading || !input.trim()} className="btn btn-primary mt-3">
          <ShieldCheck className="h-4 w-4" />
          {loading ? 'Redacting…' : 'Redact sensitive details'}
        </button>
      </section>

      <section className="surface p-5 sm:p-6" aria-live="polite">
        <PanelHead
          title="Safe to share"
          text="Check the result before sending it."
          action={result && <button onClick={() => { navigator.clipboard?.writeText(result.redacted_text); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }} className="btn btn-sm btn-secondary"><Copy className="h-3.5 w-3.5" />{copied ? 'Copied' : 'Copy'}</button>}
        />
        {!result ? (
          <p className="py-16 text-center text-sm text-ink-muted">The redacted version will appear here.</p>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className={`chip capitalize ${result.risk_level === 'high' ? 'bg-urgent-tint text-urgent' : result.risk_level === 'medium' ? 'bg-important-tint text-important' : 'bg-done-tint text-done'}`}>{result.risk_level} risk</span>
              {(result.detected_sensitive_items || []).map((d: string) => <span key={d} className="chip bg-canvas text-ink-soft">{d}</span>)}
            </div>
            <pre className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-canvas p-4 font-sans text-sm leading-7">{result.redacted_text}</pre>
          </>
        )}
      </section>
    </div>
  );
};
