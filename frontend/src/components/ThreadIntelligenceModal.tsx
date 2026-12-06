import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Message } from '@/types';
import {
  summarizeThread,
  extractEventTimeline,
  askThreadQuestion,
} from '@/lib/api';
import { formatDateTime } from '@/lib/ui';

interface Props {
  threadId: string | null;
  sender?: string;
  messages: Message[];
  onClose: () => void;
}

export const ThreadIntelligenceModal: React.FC<Props> = ({ threadId, sender, messages, onClose }) => {
  const [tab, setTab] = useState<'summary' | 'event' | 'ask'>('summary');
  const [loading, setLoading] = useState(false);
  const [summaryData, setSummaryData] = useState<any>(null);
  const [eventData, setEventData] = useState<any>(null);
  const [question, setQuestion] = useState('');
  const [qaResult, setQaResult] = useState<any>(null);
  const [error, setError] = useState('');

  const handleLoadSummary = async () => {
    setTab('summary');
    if (!threadId || summaryData) return;
    setLoading(true);
    setError('');
    try {
      const res = await summarizeThread(threadId);
      setSummaryData(res);
    } catch (e: any) {
      setError(`Couldn't summarize this thread (${e.message}). Check that the backend is running.`);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadEvent = async () => {
    setTab('event');
    if (!threadId || eventData) return;
    setLoading(true);
    setError('');
    try {
      const res = await extractEventTimeline(threadId);
      setEventData(res);
    } catch (e: any) {
      setError(`Couldn't build the event timeline (${e.message}). Check that the backend is running.`);
    } finally {
      setLoading(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!threadId || !question.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await askThreadQuestion(threadId, question.trim());
      setQaResult(res);
    } catch (err: any) {
      setError(`Couldn't answer that (${err.message}). Check that the backend is running.`);
    } finally {
      setLoading(false);
    }
  };

  // Load the summary once when the dialog opens (App remounts this per thread)
  useEffect(() => {
    handleLoadSummary();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!threadId) return null;

  const thread = messages.filter((m) => m.threadId === threadId).sort((a, b) => a.timestamp - b.timestamp);
  const list = (title: string, items?: string[]) =>
    items && items.length > 0 ? (
      <div>
        <h4 className="font-semibold">{title}</h4>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-soft">
          {items.map((item, i) => <li key={i}>{item}</li>)}
        </ul>
      </div>
    ) : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-night/50" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Thread details" onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-line p-5">
          <div className="min-w-0">
            <h2 className="text-xl font-bold">{sender || 'Thread'}</h2>
            <p className="truncate text-sm text-ink-muted">Thread {threadId}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="btn btn-quiet px-2"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
          <div className="space-y-2">
            {thread.length === 0 && <p className="text-ink-muted">No messages in this thread.</p>}
            {thread.map((m) => (
              <div key={m.id} className="rounded-xl bg-canvas p-3.5">
                <div className="flex justify-between gap-2 text-xs text-ink-muted">
                  <span className="font-semibold text-ink">{m.sender}</span>
                  <time>{formatDateTime(m.timestamp)}</time>
                </div>
                <p className="mt-1 whitespace-pre-line break-words leading-relaxed">{m.text}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-1 rounded-lg bg-canvas p-1">
            {[
              { key: 'summary', label: 'Summary', run: handleLoadSummary },
              { key: 'event', label: 'Event timeline', run: handleLoadEvent },
              { key: 'ask', label: 'Ask a question', run: () => { setTab('ask'); setError(''); } },
            ].map((t) => (
              <button key={t.key} onClick={t.run} aria-pressed={tab === t.key} className={`flex-1 rounded-md px-2 py-1.5 text-xs font-semibold ${tab === t.key ? 'bg-white shadow-sm' : 'text-ink-muted'}`}>
                {t.label}
              </button>
            ))}
          </div>

          {loading && <div className="skeleton h-28" aria-label="Analyzing thread" />}
          {error && !loading && <p className="rounded-lg bg-important-tint px-3 py-2.5 text-important">{error}</p>}

          {tab === 'summary' && summaryData && !loading && (
            <div className="space-y-4">
              <p className="rounded-xl bg-brand-tint p-3.5 font-semibold">{summaryData.one_line_purpose}</p>
              {list('Your actions', summaryData.user_actions_required)}
              {list('Deadlines and dates', summaryData.deadlines_and_dates)}
              {list('Key updates', summaryData.key_updates)}
            </div>
          )}

          {tab === 'event' && eventData && !loading && (
            <div className="space-y-3">
              <div>
                <h4 className="font-semibold">{eventData.event_name || 'Event details'}</h4>
                <p className="text-xs text-ink-muted">Organizer: {eventData.organizer || 'Unclear'}. Type: {eventData.event_type || 'Unclear'}.</p>
              </div>
              {(eventData.timeline || []).map((m: any, i: number) => (
                <div key={i} className="rounded-xl border border-line p-3.5">
                  <div className="font-semibold">{m.milestone}</div>
                  <div className="mt-0.5 text-xs text-ink-muted">{m.date || 'Date unclear'} {m.time ? `at ${m.time}` : ''}. Owner: {m.owner || 'Unclear'}.</div>
                  {m.consequence_if_missed && m.consequence_if_missed !== 'Unclear' && <div className="mt-1 text-xs text-urgent">If missed: {m.consequence_if_missed}</div>}
                </div>
              ))}
            </div>
          )}

          {tab === 'ask' && (
            <div className="space-y-3">
              <form onSubmit={handleAsk} className="flex gap-2">
                <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What is the exact deadline?" aria-label="Question" className="field" />
                <button type="submit" disabled={loading || !question.trim()} className="btn btn-primary">Ask</button>
              </form>
              {qaResult && (
                <div className="space-y-2 rounded-xl bg-canvas p-3.5">
                  <p className="font-semibold">{qaResult.answer}</p>
                  {qaResult.evidence_excerpt && <p className="leading-7"><span className="evidence-mark">“{qaResult.evidence_excerpt}”</span></p>}
                  {qaResult.is_ambiguous && qaResult.ambiguity_note && <p className="text-xs text-important">{qaResult.ambiguity_note}</p>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
