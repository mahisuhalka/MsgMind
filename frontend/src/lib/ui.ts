import type { Channel, Priority } from '@/types';

export function priorityBadgeClasses(p: Priority): string {
  switch (p) {
    case 'urgent':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'important':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export function channelClasses(c: Channel): string {
  switch (c) {
    case 'Email':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Slack':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default:
      return 'bg-teal-50 text-teal-700 border-teal-200';
  }
}

export function channelIconName(c: Channel): 'mail' | 'hash' | 'message-circle' {
  switch (c) {
    case 'Email':
      return 'mail';
    case 'Slack':
      return 'hash';
    default:
      return 'message-circle';
  }
}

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
