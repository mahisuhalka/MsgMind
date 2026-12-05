import React, { useState } from 'react';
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

  return (
    <div className="rise mt-5 rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Daily Action Briefing</h2>
          <p className="text-xs text-slate-500">
            AI digest of overdue tasks, today’s deadlines, and top 3 priorities.
          </p>
        </div>
        <button
          onClick={open ? () => setOpen(false) : loadBriefing}
          className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 btn-glow"
        >
          {open ? 'Hide Briefing' : 'Generate Today’s Brief'}
        </button>
      </div>

      {open && (
        <div className="rise mt-4 border-t border-slate-100 pt-3 text-sm">
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3" aria-label="Synthesizing daily brief">
              {[0, 1, 2].map((n) => <div key={n} className="skeleton h-24 rounded-xl" />)}
            </div>
          )}
          {briefing && !loading && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div style={{ animationDelay: '0ms' }} className="rise rounded-xl bg-rose-50/70 p-3 border border-rose-100">
                <div className="font-semibold text-rose-900 mb-1">Top 3 Priorities</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {(briefing.top_three_priorities || []).length === 0 ? (
                    <li>No urgent items right now</li>
                  ) : (
                    (briefing.top_three_priorities || []).map((p: string, i: number) => <li key={i}>{p}</li>)
                  )}
                </ul>
              </div>
              <div style={{ animationDelay: '90ms' }} className="rise rounded-xl bg-amber-50/70 p-3 border border-amber-100">
                <div className="font-semibold text-amber-900 mb-1">Due Today / Tomorrow</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {[...(briefing.due_today || []), ...(briefing.due_tomorrow || [])].length === 0 ? (
                    <li>No urgent deadlines due today</li>
                  ) : (
                    [...(briefing.due_today || []), ...(briefing.due_tomorrow || [])].map((d: string, i: number) => (
                      <li key={i}>{d}</li>
                    ))
                  )}
                </ul>
              </div>
              <div style={{ animationDelay: '180ms' }} className="rise rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                <div className="font-semibold text-slate-900 mb-1">Awaiting Response / Blockers</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {[...(briefing.awaiting_user_response || []), ...(briefing.waiting_on_others || [])].length === 0 ? (
                    <li>All threads up to date</li>
                  ) : (
                    [...(briefing.awaiting_user_response || []), ...(briefing.waiting_on_others || [])].map(
                      (w: string, i: number) => <li key={i}>{w}</li>
                    )
                  )}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const MasterTimelinePanel: React.FC<ExtrasProps> = ({ online, cards = [] }) => {
  const [items, setItems] = useState<any[]>([]);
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

  return (
    <div className="rise mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Consolidated Master Timeline</h2>
          <p className="text-xs text-slate-500">All dates, meetings, and deadlines merged chronologically.</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 btn-glow disabled:opacity-50"
        >
          {loading ? 'Extracting...' : 'Refresh Timeline'}
        </button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">Click "Refresh Timeline" to extract every date across your messages.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={idx}
              style={{ animationDelay: `${idx * 70}ms` }}
              className={`rise rounded-xl border p-3.5 text-sm ${
                item.has_conflict ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{item.event_or_task}</span>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800">
                  {item.date_time}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Type: {item.item_type} · Owner: {item.owner} · Confidence: {item.confidence}
              </div>
              {item.has_conflict && (
                <div className="mt-1.5 text-xs font-medium text-amber-800">Conflict: {item.conflict_note}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const TeamCommitmentsPanel: React.FC<ExtrasProps> = ({ online, cards = [] }) => {
  const [board, setBoard] = useState<any[]>([]);
  const [commitments, setCommitments] = useState<any[]>([]);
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

  return (
    <div className="mt-6 space-y-6">
      <div className="rise rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Team Action Board & Commitments</h2>
            <p className="text-xs text-slate-500">Tracks promises made by you or teammates across threads.</p>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 btn-glow disabled:opacity-50"
          >
            {loading ? 'Scanning...' : 'Scan Team & Commitments'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Team Tasks</h3>
            {board.length === 0 ? (
              <p className="text-xs text-slate-400">No shared team tasks scanned yet.</p>
            ) : (
              <div className="space-y-2.5">
                {board.map((t, i) => (
                  <div key={i} style={{ animationDelay: `${i * 70}ms` }} className="rise rounded-xl border border-slate-200 p-3 text-xs">
                    <div className="font-semibold text-slate-900">{t.task}</div>
                    <div className="text-slate-600 mt-0.5">
                      Owner: <span className="font-medium">{t.owner}</span> · Due: {t.deadline || 'TBD'}
                    </div>
                    {t.blocker && t.blocker !== 'None' && (
                      <div className="text-rose-600 mt-1">Blocker: {t.blocker}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Tracked Promises</h3>
            {commitments.length === 0 ? (
              <p className="text-xs text-slate-400">No explicit commitments scanned yet.</p>
            ) : (
              <div className="space-y-2.5">
                {commitments.map((c, i) => (
                  <div key={i} style={{ animationDelay: `${i * 70}ms` }} className="rise rounded-xl border border-slate-200 p-3 text-xs">
                    <div className="font-semibold text-slate-900">{c.description}</div>
                    <div className="text-slate-600 mt-0.5">
                      By: {c.person_responsible} · Status: {c.status} · Due: {c.deadline || 'Unspecified'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const PrivacyRedactorPanel: React.FC<{ online: boolean }> = ({ online }) => {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="rise mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">Privacy & Redaction Assistant</h2>
      <p className="text-xs text-slate-500 mb-3">
        Scrub phone numbers, emails, OTPs, roll numbers, and sensitive IDs before sharing a message thread.
      </p>
      <textarea
        rows={4}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste an email or chat snippet here to redact sensitive details..."
        className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-indigo-500 focus:outline-none"
      />
      <div className="mt-3 flex items-center justify-between">
        <button
          onClick={handleRedact}
          disabled={loading || !input.trim()}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 btn-glow disabled:opacity-50"
        >
          {loading ? 'Redacting...' : 'Redact Sensitive Info'}
        </button>
        {result && (
          <span className="text-xs font-medium text-slate-600">
            Risk Level: <strong className="uppercase">{result.risk_level}</strong>
          </span>
        )}
      </div>
      {result && (
        <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm">
          <div className="text-xs font-semibold text-slate-700 mb-1">
            Detected: {(result.detected_sensitive_items || []).join(', ') || 'None'}
          </div>
          <pre className="whitespace-pre-wrap font-sans text-slate-800">{result.redacted_text}</pre>
        </div>
      )}
    </div>
  );
};