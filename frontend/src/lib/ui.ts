import { Hash, Mail, MessageCircle } from 'lucide-react';
import type { Channel, Priority } from '@/types';

export function priorityBadgeClasses(p: Priority): string {
  switch (p) {
    case 'urgent':
      return 'bg-urgent-tint text-urgent';
    case 'important':
      return 'bg-important-tint text-important';
    default:
      return 'bg-slate-100 text-ink-muted';
  }
}

export const channelMeta: Record<Channel, { icon: typeof Mail; classes: string }> = {
  Email: { icon: Mail, classes: 'bg-brand-tint text-brand' },
  Slack: { icon: Hash, classes: 'bg-violet-50 text-violet-700' },
  WhatsApp: { icon: MessageCircle, classes: 'bg-done-tint text-done' },
};

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
