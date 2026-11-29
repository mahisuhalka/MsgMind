export type Priority = 'urgent' | 'important' | 'general';

export type Channel = 'Email' | 'Slack' | 'WhatsApp';

export type CardStatus = 'pending' | 'needs-review' | 'completed';

export interface Message {
  id: string;
  threadId: string;
  sender: string;
  channel: Channel;
  timestamp: number;
  text: string;
  priority: Priority;
  reasoning: string;
}

export interface ActionCard {
  id: string;
  threadId: string;
  title: string;
  priority: Priority;
  deadline: string;
  status: CardStatus;
  evidence: { quote: string; source: string; timestamp: number };
  history: { timestamp: number; entry: string }[];
}

export interface StatCount {
  key: 'urgent' | 'important' | 'general' | 'pending' | 'review';
  label: string;
  value: number;
}
