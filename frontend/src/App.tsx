import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ActionCard, Message, Priority, StatCount } from '@/types';
import { initialCards, initialMessages } from '@/data';
import {
  completeAction,
  fetchDashboardState,
  syncGmail,
  updateActionCard,
} from '@/lib/api';

import { Header } from '@/components/Header';
import { StatsRow } from '@/components/StatsRow';
import { Inbox } from '@/components/Inbox';
import { AuroraBackground, TabSwap, Toast } from '@/components/Motion';
import { ActionPanel } from '@/components/ActionPanel';
import { ImportJsonModal } from '@/components/ImportJsonModal';
import { ThreadIntelligenceModal } from '@/components/ThreadIntelligenceModal';
import {
  WhatsAppDrawer,
  type ExtractedItem,
  type WhatsAppChat,
} from '@/components/WhatsAppDrawer';

import {
  DailyBriefingBanner,
  MasterTimelinePanel,
  PrivacyRedactorPanel,
  TeamCommitmentsPanel,
} from '@/components/WorkspaceExtras';

import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  LayoutDashboard,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';

const MIN = 60 * 1000;

type Tab = 'workspace' | 'timeline' | 'team' | 'privacy';

const tabs: {
  id: Tab;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    id: 'workspace',
    label: 'Workspace',
    description: 'Inbox & Actions',
    icon: LayoutDashboard,
  },
  {
    id: 'timeline',
    label: 'Timeline',
    description: 'Master Timeline',
    icon: CalendarDays,
  },
  {
    id: 'team',
    label: 'Team',
    description: 'Shared Commitments',
    icon: Users,
  },
  {
    id: 'privacy',
    label: 'Privacy',
    description: 'Privacy Redactor',
    icon: ShieldCheck,
  },
];

const SAMPLE_WHATSAPP_CHATS: WhatsAppChat[] = [
  {
    id: 'grp-capstone-team',
    name: 'Capstone Team Chat',
    isGroup: true,
    unread: 3,
    messages: [
      { id: 'w1', sender: 'Arjun', timestamp: '10:02 AM', text: 'Morning everyone' },
      { id: 'w2', sender: 'Neha', timestamp: '10:04 AM', text: 'lol that meme is wild 😂' },
      {
        id: 'w3',
        sender: 'Arjun',
        timestamp: '10:11 AM',
        text: 'Reminder: slide deck draft is due tomorrow by 5 PM before faculty review',
      },
      {
        id: 'w4',
        sender: 'Kabir',
        timestamp: '10:15 AM',
        text: "I'll take the architecture diagram and upload it tonight",
      },
      { id: 'w5', sender: 'Neha', timestamp: '10:18 AM', text: 'same' },
      {
        id: 'w6',
        sender: 'Arjun',
        timestamp: '10:40 AM',
        text: "Decided we're going with the 3-minute live demo format instead of a pre-recorded video",
      },
    ],
  },
  {
    id: 'grp-project-sync',
    name: 'Project & Deadlines',
    isGroup: true,
    messages: [
      { id: 'p1', sender: 'Rohan', timestamp: '2:10 PM', text: 'anyone on campus today?' },
      {
        id: 'p2',
        sender: 'Rohan',
        timestamp: '2:14 PM',
        text: 'Final report needs to be submitted by Friday 3 PM',
      },
    ],
  },
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [cards, setCards] = useState<ActionCard[]>(initialCards);

  const [viewingThread, setViewingThread] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [waChats, setWaChats] = useState<WhatsAppChat[]>(SAMPLE_WHATSAPP_CHATS);
  const [toast, setToast] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<Tab>('workspace');

  const [online, setOnline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [serverCounts, setServerCounts] = useState<StatCount[] | null>(null);

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const applyState = useCallback(
    (data: Awaited<ReturnType<typeof fetchDashboardState>>) => {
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
    },
    []
  );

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

  async function handleSyncGmail() {
    setSyncing(true);

    try {
      await syncGmail();
    } catch {
      showToast('Gmail sync failed — backend unreachable.');
    }

    const ok = await refreshState();

    if (ok) {
      showToast('Sync complete — dashboard updated.');
    }

    setSyncing(false);
  }

  function addMessage(
    msg: Omit<Message, 'id' | 'timestamp'>,
    tsOffsetMin = 0
  ): Message {
    const full: Message = {
      ...msg,
      id: `m-${Date.now()}-${Math.random()}`,
      timestamp: Date.now() - tsOffsetMin * MIN,
    };

    setMessages((prev) => [...prev, full]);

    return full;
  }

  function addHistory(cardId: string, entry: string) {
    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              history: [...c.history, { timestamp: Date.now(), entry }],
            }
          : c
      )
    );
  }

  async function handleAddActionToMsgMind(
    item: ExtractedItem,
    chatName: string
  ) {
    const threadId = `wa-${chatName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const priority: Priority = item.type === 'deadline' ? 'urgent' : 'important';

    try {
      const res = await fetch('http://localhost:8000/api/whatsapp/to-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thread_id: threadId,
          title: item.title,
          owner: item.owner,
          deadline: item.due,
          priority: item.type === 'deadline' ? 'Urgent' : 'Important',
          quote: item.quote,
          source_message_id: item.sourceMessageId,
        }),
      });

      if (res.ok) {
        await refreshState();
        showToast(`Added "${item.title}" from ${chatName} to actions.`);
        return;
      }
    } catch {
      // Fall back to local action card if backend endpoint isn't reachable.
    }

    setCards((prev) => {
      const existingIdx = prev.findIndex(
        (c) => c.threadId === threadId && c.status !== 'completed'
      );

      if (existingIdx !== -1) {
        return prev.map((c, idx) =>
          idx === existingIdx
            ? {
                ...c,
                deadline: item.due || c.deadline,
                history: [
                  ...c.history,
                  {
                    timestamp: Date.now(),
                    entry: `Updated from WhatsApp (${chatName}): ${item.title}`,
                  },
                ],
              }
            : c
        );
      }

      const newCard: ActionCard = {
        id: `a-wa-${Date.now()}`,
        threadId,
        title: item.title,
        priority,
        deadline: item.due || 'No deadline set',
        status: 'pending',
        evidence: {
          quote: item.quote,
          source: item.owner ? `${item.owner} (${chatName})` : chatName,
          timestamp: Date.now(),
        },
        history: [
          {
            timestamp: Date.now(),
            entry: `Created from WhatsApp group "${chatName}"`,
          },
        ],
      };

      return [newCard, ...prev];
    });

    showToast(`Added "${item.title}" to Action Center.`);
  }

  function simulateDeadlineShift() {
    addMessage({
      threadId: 'T1',
      sender: 'Sarah (HR)',
      channel: 'Email',
      text: 'Update: You can confirm by 7 PM instead — the panel ran long, so we pushed the cutoff back.',
      priority: 'urgent',
      reasoning:
        'Follow-up from same thread shifts an active deadline later today.',
    });

    setCards((prev) =>
      prev.map((c) =>
        c.threadId === 'T1' && c.status !== 'completed'
          ? { ...c, deadline: 'Today, 7:00 PM' }
          : c
      )
    );

    const card = cards.find(
      (c) => c.threadId === 'T1' && c.status !== 'completed'
    );

    if (card) {
      addHistory(card.id, 'Deadline updated from 5:00 PM to 7:00 PM');
    }

    showToast(
      'Deadline shift applied: T1 card updated to 7 PM, no duplicate created.'
    );
  }

  function simulateConflictingDate() {
    addMessage({
      threadId: 'T6',
      sender: 'Priya (Product)',
      channel: 'Slack',
      text: "Submit project report by Monday — actually wait, let's check if Wednesday works better for the stakeholders.",
      priority: 'important',
      reasoning:
        'Conflicting dates in one message; ambiguous deadline needs human review.',
    });

    setCards((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        threadId: 'T6',
        title: 'Submit project report',
        priority: 'important',
        deadline: 'Mon or Wed — conflicting',
        status: 'needs-review',
        evidence: {
          quote:
            "Submit project report by Monday — actually wait, let's check if Wednesday works",
          source: 'Priya (Product)',
          timestamp: Date.now(),
        },
        history: [
          {
            timestamp: Date.now(),
            entry: 'Action card created from Slack message',
          },
          {
            timestamp: Date.now(),
            entry: 'Flagged for review: two conflicting dates detected',
          },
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

    showToast(
      'Marketing noise filtered into General — no action card created.'
    );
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
      setCards((prev) =>
        prev.map((c) =>
          c.id === card.id ? { ...c, status: 'completed' as const } : c
        )
      );

      addHistory(card.id, 'Marked complete');
    }

    showToast('Action marked complete.');
  }

  function reopenCard(cardId: string) {
    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId ? { ...c, status: 'pending' as const } : c
      )
    );

    addHistory(cardId, 'Reopened');
  }

  async function saveCardEdit(
    cardId: string,
    title: string,
    deadline: string
  ) {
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
        // Fall back to local update.
      }
    }

    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, title, deadline } : c))
    );

    addHistory(cardId, `Edited manually — deadline set to ${deadline}`);
  }

  async function setReviewDecision(
    cardId: string,
    priority: Priority,
    deadline: string
  ) {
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
        // Fall back to local update.
      }
    }

    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? { ...c, priority, deadline, status: 'pending' as const }
          : c
      )
    );

    addHistory(cardId, `Reviewed: deadline confirmed as ${deadline}`);

    showToast('Card resolved and moved to Pending Actions.');
  }

  function importMessages(
    parsed: {
      sender: string;
      channel: Message['channel'];
      text: string;
      priority?: Priority;
    }[]
  ) {
    const newMsgs: Message[] = parsed.map((p, i) => ({
      id: `m-imp-${Date.now()}-${i}`,
      threadId: `IMP-${Date.now()}-${i}`,
      sender: p.sender || 'Unknown sender',
      channel: p.channel || 'Email',
      timestamp: Date.now(),
      text: p.text,
      priority: (p.priority?.toLowerCase() as Priority) || 'general',
      reasoning:
        p.priority?.toLowerCase() === 'urgent' ||
        p.priority?.toLowerCase() === 'important'
          ? 'Imported message with explicit priority tag.'
          : 'Imported message; no commitment detected.',
    }));

    setMessages((prev) => [...prev, ...newMsgs]);

    showToast(
      `Imported ${newMsgs.length} message${newMsgs.length === 1 ? '' : 's'}.`
    );
  }

  const activeCards = useMemo(
    () => cards.filter((c) => c.status !== 'completed'),
    [cards]
  );

  const completedCards = useMemo(
    () => cards.filter((c) => c.status === 'completed'),
    [cards]
  );

  const localStats = useMemo<StatCount[]>(() => {
    const count = (p: Priority) =>
      messages.filter((m) => m.priority === p).length;

    return [
      { key: 'urgent', label: 'Urgent', value: count('urgent') },
      { key: 'important', label: 'Important', value: count('important') },
      { key: 'general', label: 'General', value: count('general') },
      {
        key: 'pending',
        label: 'Pending Actions',
        value: activeCards.filter((c) => c.status === 'pending').length,
      },
      {
        key: 'review',
        label: 'Needs Review',
        value: activeCards.filter((c) => c.status === 'needs-review').length,
      },
    ];
  }, [messages, activeCards]);

  const urgencyRatio = useMemo(() => {
    if (messages.length === 0) return 0;

    return (
      messages.filter((m) => m.priority === 'urgent').length /
      messages.length
    );
  }, [messages]);

  const viewingSender = useMemo(
    () => messages.find((m) => m.threadId === viewingThread)?.sender,
    [messages, viewingThread]
  );

  const displayedStats = online && serverCounts ? serverCounts : localStats;

  const totalMessages = messages.length;

  return (
    <div className="relative min-h-screen overflow-x-hidden text-[#282637]">
      <AuroraBackground urgency={urgencyRatio} />

      <Header
        onImport={() => setImportOpen(true)}
        onSendWhatsApp={(msg) => {
          addMessage(msg);
          showToast(`WhatsApp message added (${msg.priority}).`);
        }}
        onOpenWhatsApp={() => setWaOpen(true)}
        onSimulate={(kind) =>
          kind === 'deadline'
            ? simulateDeadlineShift()
            : kind === 'conflict'
              ? simulateConflictingDate()
              : simulatePromoNoise()
        }
        onSyncGmail={handleSyncGmail}
        syncing={syncing}
        online={online}
      />

      <main className="relative z-10 mx-auto max-w-[1440px] px-5 pb-20 sm:px-8 lg:px-10">
        {/* PAGE INTRODUCTION */}
        <section className="relative mb-7 mt-9 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="rise">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-[6px] w-[6px] rounded-full bg-[#8c7bd4]" />
              <span className="eyebrow">YOUR COMMUNICATION HUB</span>
            </div>

            <h1 className="max-w-2xl text-[30px] font-extrabold leading-[1.15] tracking-[-1.5px] text-[#292738] sm:text-[38px]">
              Your day,{' '}
              <span className="text-gradient">in perspective.</span>
            </h1>

            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-[#858391] sm:text-[14px]">
              One intelligent workspace for messages, commitments and
              everything that needs your attention.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start rounded-2xl border border-white/80 bg-white/75 px-4 py-3 shadow-[0_5px_20px_rgba(35,31,58,0.04)] backdrop-blur-md md:self-auto">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                online
                  ? 'bg-[#e9f6f0] text-[#31866c]'
                  : 'bg-[#fff5e8] text-[#c18a42]'
              }`}
            >
              {online ? (
                <Wifi className="h-4 w-4" />
              ) : (
                <WifiOff className="h-4 w-4" />
              )}
            </div>

            <div>
              <p className="text-[11px] font-bold text-[#393747]">
                {online ? 'Connected workspace' : 'Demo workspace'}
              </p>

              <p className="mt-0.5 text-[10px] text-[#93909e]">
                {online ? 'Live backend connection' : 'Sample data available'}
              </p>
            </div>

            {online && (
              <span className="ml-2 h-2 w-2 rounded-full bg-[#60b991] shadow-[0_0_0_4px_rgba(96,185,145,0.12)]" />
            )}
          </div>
        </section>

        {/* WORKSPACE NAVIGATION */}
        <nav className="mb-7 flex gap-1.5 overflow-x-auto rounded-2xl border border-[#ebe9f0] bg-white/80 p-1.5 shadow-[0_3px_14px_rgba(35,31,58,0.035)] backdrop-blur-xl">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`group relative flex min-w-0 flex-1 items-center justify-center gap-2.5 rounded-xl px-3 py-3 text-left transition-all duration-200 sm:justify-start sm:px-4 ${
                  active
                    ? 'bg-[#7565c9] text-white shadow-[0_4px_12px_rgba(117,101,201,0.2)]'
                    : 'text-[#777483] hover:bg-[#f6f4fb] hover:text-[#6254ad]'
                }`}
              >
                <Icon
                  className={`h-[17px] w-[17px] shrink-0 ${
                    active
                      ? 'text-white'
                      : 'text-[#a29eae] group-hover:text-[#7565c9]'
                  }`}
                />

                <span className="min-w-0">
                  <span className="block whitespace-nowrap text-[11px] font-bold sm:text-[12px]">
                    {tab.label}
                  </span>

                  <span
                    className={`mt-0.5 hidden whitespace-nowrap text-[9px] sm:block ${
                      active ? 'text-white/70' : 'text-[#aaa7b2]'
                    }`}
                  >
                    {tab.description}
                  </span>
                </span>

                {active && (
                  <ArrowUpRight className="ml-auto hidden h-3.5 w-3.5 text-white/70 sm:block" />
                )}
              </button>
            );
          })}
        </nav>

        {/* MAIN CONTENT */}
        <TabSwap id={activeTab}>
          {activeTab === 'workspace' && (
            <div className="space-y-6">
              {/* DAILY BRIEFING */}
              <section className="rise">
                <DailyBriefingBanner
                  online={online}
                  messages={messages}
                  cards={cards}
                />
              </section>

              {/* ANALYTICS */}
              <section>
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <p className="eyebrow">AT A GLANCE</p>
                    <h2 className="mt-1 text-[17px] font-bold text-[#343243]">
                      Your communication overview
                    </h2>
                  </div>

                  <div className="hidden items-center gap-1.5 text-[10px] font-medium text-[#9693a0] sm:flex">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#66aa8c]" />
                    <span>Live workspace insights</span>
                  </div>
                </div>

                <StatsRow
                  stats={displayedStats}
                  loading={loading && !online}
                />
              </section>

              {/* INBOX AND ACTIONS */}
              <section>
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <p className="eyebrow">YOUR WORKSPACE</p>
                    <h2 className="mt-1 text-[17px] font-bold text-[#343243]">
                      Messages & commitments
                    </h2>
                  </div>

                  <span className="rounded-full border border-[#eae8f0] bg-white/80 px-3 py-1.5 text-[10px] font-semibold text-[#858391]">
                    {totalMessages} messages
                  </span>
                </div>

                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-5 lg:gap-6">
                  <section className="min-w-0 lg:col-span-3">
                    <Inbox messages={messages} cards={cards} />
                  </section>

                  <section className="min-w-0 lg:col-span-2">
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
              </section>
            </div>
          )}

          {activeTab === 'timeline' && (
            <MasterTimelinePanel online={online} cards={cards} />
          )}

          {activeTab === 'team' && (
            <TeamCommitmentsPanel online={online} cards={cards} />
          )}

          {activeTab === 'privacy' && (
            <PrivacyRedactorPanel online={online} />
          )}
        </TabSwap>

        {/* FOOTER */}
        <footer className="mt-16 border-t border-[#e9e7ef] pt-5">
          <div className="flex flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#7565c9] text-white">
                <span className="text-[10px] font-extrabold">M</span>
              </div>

              <span className="text-[11px] font-bold text-[#777483]">
                MsgMind
              </span>

              <span className="text-[10px] text-[#c0bdc8]">·</span>

              <span className="text-[10px] text-[#aaa7b2]">
                Intelligent communication workspace
              </span>
            </div>

            <p className="text-[10px] text-[#aaa7b2]">
              Built to make every message meaningful.
            </p>
          </div>
        </footer>
      </main>

      {/* MODALS & DRAWERS */}
      <WhatsAppDrawer
        isOpen={waOpen}
        onClose={() => setWaOpen(false)}
        chats={waChats}
        onImportChat={(newChat) => setWaChats((prev) => [newChat, ...prev])}
        onAddActionToMsgMind={handleAddActionToMsgMind}
      />

      <ThreadIntelligenceModal
        threadId={viewingThread}
        sender={viewingSender}
        onClose={() => setViewingThread(null)}
      />

      {importOpen && (
        <ImportJsonModal
          onClose={() => setImportOpen(false)}
          onImport={importMessages}
        />
      )}

      <Toast text={toast} />
    </div>
  );
}