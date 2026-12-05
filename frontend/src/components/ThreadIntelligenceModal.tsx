import React, { useState } from 'react';
import {
  summarizeThread,
  extractEventTimeline,
  askThreadQuestion,
} from '../lib/api';

interface Props {
  threadId: string | null;
  sender?: string;
  onClose: () => void;
}

export const ThreadIntelligenceModal: React.FC<Props> = ({ threadId, sender, onClose }) => {
  const [tab, setTab] = useState<'summary' | 'event' | 'ask'>('summary');
  const [loading, setLoading] = useState(false);
  const [summaryData, setSummaryData] = useState<any>(null);
  const [eventData, setEventData] = useState<any>(null);
  const [question, setQuestion] = useState('');
  const [qaResult, setQaResult] = useState<any>(null);
  const [error, setError] = useState('');

  if (!threadId) return null;

  const handleLoadSummary = async () => {
    setTab('summary');
    if (summaryData) return;
    setLoading(true);
    setError('');
    try {
      const res = await summarizeThread(threadId);
      setSummaryData(res);
    } catch (e: any) {
      setError(e.message || 'Failed to summarize thread');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadEvent = async () => {
    setTab('event');
    if (eventData) return;
    setLoading(true);
    setError('');
    try {
      const res = await extractEventTimeline(threadId);
      setEventData(res);
    } catch (e: any) {
      setError(e.message || 'Failed to extract event timeline');
    } finally {
      setLoading(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await askThreadQuestion(threadId, question.trim());
      setQaResult(res);
    } catch (err: any) {
      setError(err.message || 'Could not answer question');
    } finally {
      setLoading(false);
    }
  };

  // Trigger summary on first open if not yet loaded
  if (tab === 'summary' && !summaryData && !loading && !error) {
    handleLoadSummary();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl border border-slate-200 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Thread Intelligence</h3>
            <p className="text-xs text-slate-500">
              {sender ? `${sender} · ` : ''}Thread: {threadId}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg px-2.5 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Close
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={handleLoadSummary}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === 'summary' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Smart Summary
          </button>
          <button
            onClick={handleLoadEvent}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === 'event' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Event Timeline
          </button>
          <button
            onClick={() => setTab('ask')}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === 'ask' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Ask Thread
          </button>
        </div>

        {loading && <p className="mt-4 text-sm text-indigo-600">Analyzing thread...</p>}
        {error && <p className="mt-4 text-sm text-rose-600">{error}</p>}

        {tab === 'summary' && summaryData && !loading && (
          <div className="mt-4 space-y-3 text-sm text-slate-700">
            <div className="rounded-xl bg-indigo-50/60 p-3 border border-indigo-100">
              <span className="font-semibold text-indigo-950">Purpose: </span>
              {summaryData.one_line_purpose}
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">Your Actions</h4>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                {(summaryData.user_actions_required || []).map((item: string, i: number) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">Deadlines & Dates</h4>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                {(summaryData.deadlines_and_dates || []).map((item: string, i: number) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900">Key Updates</h4>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                {(summaryData.key_updates || []).map((item: string, i: number) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {tab === 'event' && eventData && !loading && (
          <div className="mt-4 space-y-3 text-sm text-slate-700">
            <div className="rounded-xl bg-amber-50/70 p-3 border border-amber-100">
              <div className="font-semibold text-slate-900">{eventData.event_name || 'Event Details'}</div>
              <div className="text-xs text-slate-600 mt-0.5">
                Organizer: {eventData.organizer || 'Unclear'} · Type: {eventData.event_type || 'Unclear'}
              </div>
            </div>
            <div className="space-y-2">
              {(eventData.timeline || []).map((m: any, i: number) => (
                <div key={i} className="rounded-xl border border-slate-200 p-3">
                  <div className="font-medium text-slate-900">{m.milestone}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {m.date || 'Date unclear'} {m.time ? `at ${m.time}` : ''} · Owner: {m.owner || 'Unclear'}
                  </div>
                  {m.consequence_if_missed && m.consequence_if_missed !== 'Unclear' && (
                    <div className="text-xs text-rose-600 mt-1">If missed: {m.consequence_if_missed}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'ask' && (
          <div className="mt-4 space-y-3">
            <form onSubmit={handleAsk} className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask e.g. What is the exact deadline or submission link?"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Ask
              </button>
            </form>

            {qaResult && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm space-y-2">
                <p className="text-slate-900 font-medium">{qaResult.answer}</p>
                {qaResult.evidence_excerpt && (
                  <blockquote className="border-l-2 border-indigo-400 pl-2.5 text-xs italic text-slate-600">
                    "{qaResult.evidence_excerpt}"
                  </blockquote>
                )}
                {qaResult.is_ambiguous && qaResult.ambiguity_note && (
                  <p className="text-xs text-amber-700">Note: {qaResult.ambiguity_note}</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};