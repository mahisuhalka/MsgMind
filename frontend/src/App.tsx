import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ActionCard, Message, Priority, StatCount } from '@/types';
import { initialCards, initialMessages } from '@/data';
import { completeAction, fetchDashboardState, syncGmail, updateActionCard } from '@/lib/api';
import { Header } from '@/components/Header';
import { StatsRow, type Filter } from '@/components/StatsRow';
import { FocusHero } from '@/components/FocusHero';
import { Sidebar, views, type View } from '@/components/Sidebar';
import { Inbox } from '@/components/Inbox';
import { TabSwap, Toast } from '@/components/Motion';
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
  const [activeTab, setActiveTab] = useState<View>('workspace');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const [online, setOnline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const applyState = useCallback((data: Awaited<ReturnType<typeof fetchDashboardState>>) => {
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
    const full: Message = { ...msg, id: `m-${Date.now()}-${Math.random()}`, timestamp: Date.now() - tsOffsetMin * MIN };
    setMessages((prev) => [...prev, full]);
    return full;
  }

  function addHistory(cardId: string, entry: string) {
    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, history: [...c.history, { timestamp: Date.now(), entry }] } : c)),
    );
  }

  function simulateDeadlineShift() {
    addMessage({
      threadId: 'T1',
      sender: 'Sarah (HR)',
      channel: 'Email',
      text: 'Update: You can confirm by 7 PM instead — the panel ran long, so we pushed the cutoff back.',
      priority: 'urgent',
      reasoning: 'Follow-up from same thread shifts an active deadline later today.',
    });
    setCards((prev) =>
      prev.map((c) => (c.threadId === 'T1' && c.status !== 'completed' ? { ...c, deadline: 'Today, 7:00 PM' } : c)),
    );
    const card = cards.find((c) => c.threadId === 'T1' && c.status !== 'completed');
    if (card) addHistory(card.id, 'Deadline updated from 5:00 PM to 7:00 PM');
    showToast('Deadline shift applied: T1 card updated to 7 PM, no duplicate created.');
  }

  function simulateConflictingDate() { addMessage({ threadId: 'T6', sender: 'Priya (Product)', channel: 'Slack', text: "Submit project report by Monday — actually wait, let's check if Wednesday works better for the stakeholders.", priority: 'important', reasoning: 'Conflicting dates in one message; ambiguous deadline needs human review.', }); setCards((prev) => [ ...prev, { id: `a-${Date.now()}`,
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

  const stats = useMemo<StatCount[]>(() => {
    const count = (p: Priority) => messages.filter((m) => m.priority === p).length;
    return [
      { key: 'urgent', label: 'Urgent', value: count('urgent') },
      { key: 'important', label: 'Important', value: count('important') },
      { key: 'general', label: 'General', value: count('general') },
      { key: 'pending', label: 'Pending Actions', value: activeCards.filter((c) => c.status === 'pending').length },
      { key: 'review', label: 'Needs Review', value: activeCards.filter((c) => c.status === 'needs-review').length },
    ];
  }, [messages, activeCards]);

  const nextCard = useMemo(() => {
    const rank = { urgent: 0, important: 1, general: 2 };
    return activeCards.filter((c) => c.status === 'pending').sort((a, b) => rank[a.priority] - rank[b.priority])[0];
  }, [activeCards]);

  const viewingSender = useMemo(
    () => messages.find((m) => m.threadId === viewingThread)?.sender,
    [messages, viewingThread],
  );

  const view = views.find((v) => v.id === activeTab)!;

  return (
    <div className="min-h-screen">
      <Sidebar active={activeTab} onChange={setActiveTab} online={online} openActions={activeCards.length} />

      <div className="pb-20 lg:pb-0 lg:pl-64">
        <Header
          title={view.label}
          subtitle={`${view.subtitle}${online ? '' : ' (demo data)'}`}
          search={search}
          onSearch={activeTab === 'workspace' ? setSearch : undefined}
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

        <main className="mx-auto max-w-[1320px] px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          <TabSwap id={activeTab}>
            {activeTab === 'workspace' && (
              <div className="space-y-5">
                <div className="grid gap-5 xl:grid-cols-5">
                  <div className="grid xl:col-span-3">
                    <FocusHero
                      card={nextCard}
                      reviewCount={activeCards.filter((c) => c.status === 'needs-review').length}
                      onComplete={handleComplete}
                      onViewThread={setViewingThread}
                    />
                  </div>
                  <div className="grid xl:col-span-2">
                    <StatsRow stats={stats} loading={loading && !online} activeKey={filter} onSelect={setFilter} />
                  </div>
                </div>

                <DailyBriefingBanner online={online} messages={messages} cards={cards} />

                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-5">
                  <div className="min-w-0 lg:col-span-3">
                    <Inbox messages={messages} filter={filter} onFilter={setFilter} search={search} />
                  </div>
                  <div className="min-w-0 lg:col-span-2">
                    <ActionPanel
                      activeCards={activeCards}
                      completedCards={completedCards}
                      onComplete={handleComplete}
                      onReopen={reopenCard}
                      onEdit={saveCardEdit}
                      onResolve={setReviewDecision}
                      onViewThread={setViewingThread}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'timeline' && <MasterTimelinePanel online={online} cards={cards} />}
            {activeTab === 'team' && <TeamCommitmentsPanel online={online} cards={cards} />}
            {activeTab === 'privacy' && <PrivacyRedactorPanel online={online} />}
          </TabSwap>
        </main>
      </div>

      {viewingThread && (
        <ThreadIntelligenceModal
          key={viewingThread}
          threadId={viewingThread}
          sender={viewingSender}
          messages={messages}
          onClose={() => setViewingThread(null)}
        />
      )}

      {importOpen && <ImportJsonModal onClose={() => setImportOpen(false)} onImport={importMessages} />}

      <Toast text={toast} />
    </div>
  );
}
