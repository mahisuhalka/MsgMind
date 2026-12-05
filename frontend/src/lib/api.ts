import type { ActionCard, CardStatus, Channel, Message, Priority } from '@/types';

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const API_BASE =
  import.meta.env.VITE_API_BASE ||
  (isLocalHost ? 'http://127.0.0.1:8000' : 'https://swbp2330-8000.inc1.devtunnels.ms');
  
export interface Counts {
  urgent: number;
  important: number;
  general: number;
  pending_actions: number;
  needs_review: number;
  completed: number;
}

export async function switchGmailAccount(): Promise<void> {
  await request('/auth/switch-gmail', { method: 'POST' });
}

export interface DashboardState {
  counts: Counts;
  messages: Message[];
  actions: ActionCard[];
}

type RawRecord = Record<string, unknown>;

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function toChannel(v: unknown): Channel {
  const s = str(v).toLowerCase();
  if (s === 'whatsapp') return 'WhatsApp';
  if (s === 'slack') return 'Slack';
  return 'Email';
}

function toPriority(v: unknown): Priority {
  const s = str(v).toLowerCase();
  if (s === 'urgent') return 'urgent';
  if (s === 'important') return 'important';
  return 'general';
}

function toStatus(v: unknown): CardStatus {
  const s = str(v).toLowerCase().replace(/-/g, '_');
  if (s === 'needs_review') return 'needs-review';
  if (s === 'completed') return 'completed';
  return 'pending';
}

function mapHistory(raw: unknown): ActionCard['history'] {
  if (!Array.isArray(raw)) return [];
  return raw.map((h, i) => {
    if (typeof h === 'string') return { timestamp: Date.now(), entry: h };
    const r = h as RawRecord;
    const ts = typeof r.timestamp === 'number' ? r.timestamp : Date.now();
    return { timestamp: ts, entry: str(r.entry ?? r.text ?? r.message, 'Update') || `Update ${i + 1}` };
  });
}

function mapMessage(raw: RawRecord, i: number): Message {
  const ts = typeof raw.timestamp === 'number' ? raw.timestamp : Date.now();
  return {
    id: str(raw.id, `srv-${i}-${ts}`),
    threadId: str(raw.thread_id ?? raw.threadId ?? raw.id, `srv-${i}`),
    sender: str(raw.sender, 'Unknown sender'),
    channel: toChannel(raw.source ?? raw.channel),
    timestamp: ts,
    text: str(raw.text ?? raw.body, ''),
    priority: toPriority(raw.category ?? raw.priority),
    reasoning: str(raw.reason ?? raw.reasoning, 'No reasoning provided.'),
  };
}

function mapAction(raw: RawRecord): ActionCard {
  const ts = typeof raw.timestamp === 'number' ? raw.timestamp : Date.now();
  const evidence = (raw.evidence ?? null) as RawRecord | null;
  return {
    id: str(raw.id, `a-${ts}`),
    threadId: str(raw.thread_id ?? raw.threadId ?? raw.id, ''),
    title: str(raw.title, 'Untitled action'),
    priority: toPriority(raw.priority ?? raw.category),
    deadline: str(raw.deadline, 'No deadline'),
    status: toStatus(raw.status),
    evidence: {
      quote: str(raw.evidence_quote ?? evidence?.quote ?? raw.evidence, ''),
      source: str(raw.source ?? evidence?.source, 'System'),
      timestamp: ts,
    },
    history: mapHistory(raw.history),
  };
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const headers = init?.body ? { 'Content-Type': 'application/json', ...(init.headers ?? {}) } : init?.headers;
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res;
}

async function requestJson(path: string, init?: RequestInit) {
  return (await request(path, init)).json();
}

export async function fetchDashboardState(): Promise<DashboardState> {
  const res = await request('/dashboard-state');
  const data = (await res.json()) as RawRecord;
  const rawCounts = (data.counts ?? {}) as RawRecord;
  const rawMessages = Array.isArray(data.messages) ? data.messages : [];
  const rawActions = Array.isArray(data.actions) ? data.actions : [];

  return {
    counts: {
      urgent: num(rawCounts.urgent),
      important: num(rawCounts.important),
      general: num(rawCounts.general),
      pending_actions: num(rawCounts.pending_actions),
      needs_review: num(rawCounts.needs_review),
      completed: num(rawCounts.completed),
    },
    messages: rawMessages
      .filter((m): m is RawRecord => typeof m === 'object' && m !== null)
      .map(mapMessage),
    actions: rawActions
      .filter((a): a is RawRecord => typeof a === 'object' && a !== null)
      .map(mapAction),
  };
}

export async function syncGmail(): Promise<void> {
  await request('/sync/gmail');
}

export async function completeAction(actionId: string): Promise<void> {
  await request(`/actions/${encodeURIComponent(actionId)}/complete`, { method: 'POST' });
}

export async function fetchDailyBriefing() {
  return requestJson('/features/daily-briefing');
}

export async function summarizeThread(thread_id: string) {
  return requestJson('/features/summarize', {
    method: 'POST',
    body: JSON.stringify({ thread_id }),
  });
}

export async function extractEventTimeline(thread_id: string) {
  return requestJson('/features/extract-event', {
    method: 'POST',
    body: JSON.stringify({ thread_id }),
  });
}

export async function askThreadQuestion(thread_id: string, question: string) {
  return requestJson('/features/ask-thread', {
    method: 'POST',
    body: JSON.stringify({ thread_id, question }),
  });
}

export async function fetchConsolidatedTimeline() {
  return requestJson('/features/timeline');
}

export async function fetchDraftReplies(action_id: string, user_choice = 'concise and polite') {
  return requestJson('/features/draft-reply', {
    method: 'POST',
    body: JSON.stringify({ action_id, user_choice }),
  });
}

export async function fetchCommitments() {
  return requestJson('/features/commitments');
}

export async function fetchTeamBoard() {
  return requestJson('/features/team-board');
}

export async function redactText(text: string) {
  return requestJson('/features/redact', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function updateActionCard(
  action_id: string,
  payload: { title?: string; deadline?: string; priority?: string; status?: string; correction_note?: string }
) {
  return requestJson(`/actions/${action_id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function planSmartReminder(thread_id: string) {
  return requestJson('/features/reminder-plan', {
    method: 'POST',
    body: JSON.stringify({ thread_id }),
  });
}