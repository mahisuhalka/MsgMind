import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActionCard, Message, Priority, StatCount } from '@/types';
import { initialCards, initialMessages } from '@/data';
import { completeAction, fetchDashboardState, syncGmail, updateActionCard } from '@/lib/api';
import { Header } from '@/components/Header';
import { StatsRow } from '@/components/StatsRow';
import { Inbox } from '@/components/Inbox';
import { AuroraBackground, TabSwap, Toast } from '@/components/Motion';

import { ActionPanel } from '@/components/ActionPanel';
import { ImportJsonModal } from '@/components/ImportJsonModal';
import { ThreadIntelligenceModal } from '@/components/ThreadIntelligenceModal';
import {
  DailyBriefingBanner,
  MasterTimelinePanel,
  PrivacyRedactorPanel,
  TeamCommitmentsPanel,
} from '@/components/WorkspaceExtras';

const MIN = 60 * 1000;

export default function App() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [cards, setCards] = useState<ActionCard[]>(initialCards);
  const [viewingThread, setViewingThread] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'workspace' | 'timeline' | 'team' | 'privacy'>('workspace');

  const [online, setOnline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [serverCounts, setServerCounts] = useState<StatCount[] | null>(null);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const applyState = useCallback((data: Awaited<ReturnType<typeof fetchDashboardState>>) => {
    const c = data.counts;
    setServerCounts([
      { key: 'urgent', label: 'Urgent', value: c.urgent },
      { key: 'important', label: 'Important', value: c.important },
      { key: 'general', label: 'General', value: c.general },
      { key: 'pending', label: 'Pending Actions', value: c.pending_actions },
      { key: 'review', label: 'Needs Review', value: c.needs_review },
    ]);
    setMessages(data.messages);
    setCards(data.actions);
  }, []);

  const refreshState = useCallback(async (): Promise<boolean> => {
    try {
      const data = await fetchDashboardState();
      applyState(data);
      setOnline(true);
      return true;
    } catch {
      setOnline(false);
      setServerCounts(null);
      return false;
    }
  }, [applyState]);

  useEffect(() => {
    refreshState().finally(() => setLoading(false));
  }, [refreshState]);

  function handleSyncGmail() {
    setSyncing(true);
    (async () => {
      try {
        await syncGmail();
      } catch {
        showToast('Gmail sync failed — backend unreachable.');
      }
      const ok = await refreshState();
      if (ok) showToast('Sync complete — dashboard updated.');
      setSyncing(false);
    })();
  }

  function addMessage(msg: Omit<Message, 'id' | 'timestamp'>, tsOffsetMin = 0): Message {
    const full: Message = { ...msg, id: `m-${Date.now()}-${Math.random()}`, timestamp: Date.now() - tsOffsetMin * MIN }; setMessages((prev) => [...prev, full]); return full; }  function addHistory(cardId: string, entry: string) { setCards((prev) => prev.map((c) => c.id === cardId ? { ...c, history: [...c.history, { timestamp: Date.now(), entry }] } : c, ), ); }  function simulateDeadlineShift() { addMessage({ threadId: 'T1', sender: 'Sarah (HR)', channel: 'Email', text: 'Update: You can confirm by 7 PM instead — the panel ran long, so we pushed the cutoff back.', priority: 'urgent', reasoning: 'Follow-up from same thread shifts an active deadline later today.', }); setCards((prev) => prev.map((c) => c.threadId === 'T1' && c.status !== 'completed' ? { ...c, deadline: 'Today, 7:00 PM' } : c, ), ); const card = cards.find((c) => c.threadId === 'T1' && c.status !== 'completed'); if (card) { addHistory(card.id, 'Deadline updated from 5:00 PM to 7:00 PM'); } showToast('Deadline shift applied: T1 card updated to 7 PM, no duplicate created.'); }  function simulateConflictingDate() { addMessage({ threadId: 'T6', sender: 'Priya (Product)', channel: 'Slack', text: "Submit project report by Monday — actually wait, let's check if Wednesday works better for the stakeholders.", priority: 'important', reasoning: 'Conflicting dates in one message; ambiguous deadline needs human review.', }); setCards((prev) => [ ...prev, { id: `a-${Date.now()}`,
        threadId: 'T6',
        title: 'Submit project report',
        priority: 'important',
        deadline: 'Mon or Wed — conflicting',
        status: 'needs-review',
        evidence: {
          quote: "Submit project report by Monday — actually wait, let's check if Wednesday works",
          source: 'Priya (Product)',
          timestamp: Date.now(),
        },
        history: [
          { timestamp: Date.now(), entry: 'Action card created from Slack message' },
          { timestamp: Date.now(), entry: 'Flagged for review: two conflicting dates detected' },
        ],
      },
    ]);
    showToast('Conflicting dates detected: new card sent to Needs Review.');
  }

  function simulatePromoNoise() {
    addMessage({
      threadId: 'T7',
      sender: 'ShopKart Deals',
      channel: 'WhatsApp',
      text: 'URGENT!!! Only 2 hours left! 90% OFF everything — act NOW or miss out forever!!!',
      priority: 'general',
      reasoning: 'Promotional urgency bait, no personal commitment.',
    });
    showToast('Marketing noise filtered into General — no action card created.');
  }

  async function handleComplete(card: ActionCard) {
    if (online) {
      try {
        await completeAction(card.id);
      } catch {
        showToast('Could not reach backend — completing locally.');
      }
      await refreshState();
    } else {
      setCards((prev) => prev.map((c) => (c.id === card.id ? { ...c, status: 'completed' as const } : c)));
      addHistory(card.id, 'Marked complete');
    }
    showToast('Action marked complete.');
  }

  function reopenCard(cardId: string) {
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, status: 'pending' as const } : c)),
    );
    addHistory(cardId, 'Reopened');
  }

  async function saveCardEdit(cardId: string, title: string, deadline: string) {
    if (online) {
      try {
        await updateActionCard(cardId, {
          title,
          deadline,
          correction_note: `Edited manually — deadline set to ${deadline}`,
        });
        await refreshState();
        showToast('Action card updated.');
        return;
      } catch {
        // fallback to local update
      }
    }
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, title, deadline } : c)),
    );
    addHistory(cardId, `Edited manually — deadline set to ${deadline}`);
  }

  async function setReviewDecision(cardId: string, priority: Priority, deadline: string) {
    if (online) {
      try {
        await updateActionCard(cardId, {
          priority,
          deadline,
          status: 'pending',
          correction_note: `Reviewed: deadline confirmed as ${deadline}`,
        });
        await refreshState();
        showToast('Card resolved and moved to Pending Actions.');
        return;
      } catch {
        // fallback to local update
      }
    }
    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId ? { ...c, priority, deadline, status: 'pending' as const } : c,
      ),
    );
    addHistory(cardId, `Reviewed: deadline confirmed as ${deadline}`);
    showToast('Card resolved and moved to Pending Actions.');
  }

  function importMessages(parsed: { sender: string; channel: Message['channel']; text: string; priority?: Priority }[]) {
    const newMsgs: Message[] = parsed.map((p, i) => ({
      id: `m-imp-${Date.now()}-${i}`,
      threadId: `IMP-${Date.now()}-${i}`,
      sender: p.sender || 'Unknown sender',
      channel: p.channel || 'Email',
      timestamp: Date.now(),
      text: p.text,
      priority: (p.priority?.toLowerCase() as Priority) || 'general',
      reasoning:
        p.priority?.toLowerCase() === 'urgent' || p.priority?.toLowerCase() === 'important'
          ? 'Imported message with explicit priority tag.'
          : 'Imported message; no commitment detected.',
    }));
    setMessages((prev) => [...prev, ...newMsgs]);
    showToast(`Imported ${newMsgs.length} message${newMsgs.length === 1 ? '' : 's'}.`);
  }

  const activeCards = useMemo(() => cards.filter((c) => c.status !== 'completed'), [cards]);
  const completedCards = useMemo(() => cards.filter((c) => c.status === 'completed'), [cards]);

  const localStats = useMemo<StatCount[]>(() => {
    const count = (p: Priority) => messages.filter((m) => m.priority === p).length;
    return [
      { key: 'urgent', label: 'Urgent', value: count('urgent') },
      { key: 'important', label: 'Important', value: count('important') },
      { key: 'general', label: 'General', value: count('general') },
      { key: 'pending', label: 'Pending Actions', value: activeCards.filter((c) => c.status === 'pending').length },
      { key: 'review', label: 'Needs Review', value: activeCards.filter((c) => c.status === 'needs-review').length },
    ];

    const urgencyRatio = useMemo(() => {
  if (messages.length === 0) return 0;
  return messages.filter((m) => m.priority === 'urgent').length / messages.length;
}, [messages]);
  }, [messages, activeCards]);

  const viewingSender = useMemo(
    () => messages.find((m) => m.threadId === viewingThread)?.sender,
    [messages, viewingThread],
  );

  const urgencyRatio = useMemo(() => {
  if (messages.length === 0) return 0;
  return messages.filter((m) => m.priority === 'urgent').length / messages.length;
}, [messages]);

  return (
  <div className="relative min-h-screen text-slate-900">
    <AuroraBackground urgency={urgencyRatio} />

    <Header
      onImport={() => setImportOpen(true)}
      onSendWhatsApp={(msg) => {
        addMessage(msg);
        showToast(`WhatsApp message added (${msg.priority}).`);
      }}
      onSimulate={(kind) =>
        kind === 'deadline' ? simulateDeadlineShift()
        : kind === 'conflict' ? simulateConflictingDate()
        : simulatePromoNoise()
      }
      onSyncGmail={handleSyncGmail}
      syncing={syncing}
      online={online}
    />

    <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16">
      <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'workspace', label: 'Inbox & Actions' },
          { id: 'timeline', label: 'Master Timeline' },
          { id: 'team', label: 'Team & Commitments' },
          { id: 'privacy', label: 'Privacy Redactor' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <TabSwap id={activeTab}>
        {activeTab === 'workspace' && (
          <>
            <DailyBriefingBanner online={online} messages={messages} cards={cards} />
            <StatsRow stats={localStats} loading={loading && !online} />

            <div className="mt-6 grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
              <section className="lg:col-span-3 min-w-0">
                <Inbox messages={messages} cards={cards} />
              </section>
              <section className="lg:col-span-2 min-w-0">
                <ActionPanel
                  activeCards={activeCards}
                  completedCards={completedCards}
                  onComplete={handleComplete}
                  onReopen={reopenCard}
                  onEdit={saveCardEdit}
                  onResolve={setReviewDecision}
                  onViewThread={setViewingThread}
                />
              </section>
            </div>
          </>
        )}

        {activeTab === 'timeline' && <MasterTimelinePanel online={online} cards={cards} />}
        {activeTab === 'team' && <TeamCommitmentsPanel online={online} cards={cards} />}
        {activeTab === 'privacy' && <PrivacyRedactorPanel online={online} />}
      </TabSwap>
    </main>

    <ThreadIntelligenceModal
      threadId={viewingThread}
      sender={viewingSender}
      onClose={() => setViewingThread(null)}
    />

    {importOpen && (
      <ImportJsonModal onClose={() => setImportOpen(false)} onImport={importMessages} />
    )}

      <Toast text={toast} />
    </div>
  );
}