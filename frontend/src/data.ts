import type { ActionCard, Message, Priority } from '@/types';

const HOUR = 3600 * 1000;
const MIN = 60 * 1000;

function now() {
  return Date.now();
}

const t0 = now();

export const initialMessages: Message[] = [
  {
    id: 'm1',
    threadId: 'T1',
    sender: 'Sarah (HR)',
    channel: 'Email',
    timestamp: t0 - 42 * MIN,
    text: 'Hi! Please confirm your interview slot by 5 PM today so we can lock the panel. Let me know if none of the times work.',
    priority: 'urgent',
    reasoning: 'Hard deadline within hours, directly affects your interview scheduling.',
  },
  {
    id: 'm2',
    threadId: 'T2',
    sender: 'Alex (Manager)',
    channel: 'Slack',
    timestamp: t0 - 2 * HOUR,
    text: 'Heads up — budget review meeting moved to Thursday at 11 AM, please bring Q4 numbers to the table.',
    priority: 'important',
    reasoning: 'Manager request with a named deadline this week; prep work required.',
  },
  {
    id: 'm3',
    threadId: 'T3',
    sender: 'Compliance Team',
    channel: 'Email',
    timestamp: t0 - 5 * HOUR,
    text: 'Policy update review is due Friday 3 PM. Please read section 4 and acknowledge in the portal.',
    priority: 'important',
    reasoning: 'Mandatory company requirement with a fixed Friday deadline.',
  },
  {
    id: 'm4',
    threadId: 'T4',
    sender: 'Swiggy',
    channel: 'WhatsApp',
    timestamp: t0 - 25 * MIN,
    text: 'FLASH SALE! Urgent 80% off ends tonight! Order now and grab your favorite meals before time runs out!',
    priority: 'general',
    reasoning: 'Promotional urgency bait, no personal commitment.',
  },
  {
    id: 'm5',
    threadId: 'T5',
    sender: 'Rahul',
    channel: 'WhatsApp',
    timestamp: t0 - 90 * MIN,
    text: 'Team lunch this Friday at 1 PM, let me know if you are in. No pressure either way!',
    priority: 'general',
    reasoning: 'Casual social invite with no required action or consequence.',
  },
];

export const initialCards: ActionCard[] = [
  {
    id: 'a1',
    threadId: 'T1',
    title: 'Confirm interview slot',
    priority: 'urgent',
    deadline: 'Today, 5:00 PM',
    status: 'pending',
    evidence: {
      quote: 'Please confirm your interview slot by 5 PM today so we can lock the panel.',
      source: 'Sarah (HR)',
      timestamp: t0 - 42 * MIN,
    },
    history: [
      { timestamp: t0 - 42 * MIN, entry: 'Action card created from Email message' },
      { timestamp: t0 - 42 * MIN, entry: 'Deadline set to Today, 5:00 PM' },
    ],
  },
  {
    id: 'a2',
    threadId: 'T2',
    title: 'Prepare Q4 numbers for budget review',
    priority: 'important',
    deadline: 'Thu, 11:00 AM',
    status: 'pending',
    evidence: {
      quote: 'Budget review meeting moved to Thursday at 11 AM, please bring Q4 numbers.',
      source: 'Alex (Manager)',
      timestamp: t0 - 2 * HOUR,
    },
    history: [
      { timestamp: t0 - 2 * HOUR, entry: 'Action card created from Slack message' },
      { timestamp: t0 - 2 * HOUR, entry: 'Deadline set to Thu, 11:00 AM' },
    ],
  },
  {
    id: 'a3',
    threadId: 'T3',
    title: 'Review policy update',
    priority: 'important',
    deadline: 'Fri, 3:00 PM',
    status: 'pending',
    evidence: {
      quote: 'Policy update review is due Friday 3 PM.',
      source: 'Compliance Team',
      timestamp: t0 - 5 * HOUR,
    },
    history: [
      { timestamp: t0 - 5 * HOUR, entry: 'Action card created from Email message' },
      { timestamp: t0 - 5 * HOUR, entry: 'Deadline set to Fri, 3:00 PM' },
    ],
  },
];

export function priorityLabel(p: Priority): string {
  return p === 'urgent' ? 'Urgent' : p === 'important' ? 'Important' : 'General';
}
