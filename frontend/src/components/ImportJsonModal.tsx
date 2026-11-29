import { useState } from 'react';
import { X, Upload } from 'lucide-react';
import type { Message, Priority } from '@/types';

interface Props {
  onClose: () => void;
  onImport: (messages: { sender: string; channel: Message['channel']; text: string; priority?: Priority }[]) => void;
}

const example = `[
  {
    "sender": "Nina (Design)",
    "channel": "Slack",
    "text": "Can you review the landing page mock by Wednesday 2 PM?",
    "priority": "important"
  },
  {
    "sender": "Zomato",
    "channel": "WhatsApp",
    "text": "HURRY! 50% off ends soon!",
    "priority": "general"
  }
]`;

export function ImportJsonModal({ onClose, onImport }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleImport() {
    try {
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      const valid = items.filter(
        (it: unknown): it is { sender: string; channel: Message['channel']; text: string; priority?: Priority } =>
          typeof it === 'object' && it !== null && typeof (it as { text?: unknown }).text === 'string' && (it as { text: string }).text.length > 0,
      );
      if (valid.length === 0) {
        setError('No valid messages found. Each item needs at least a "text" field.');
        return;
      }
      onImport(valid);
      onClose();
    } catch {
      setError('That does not look like valid JSON. Check commas and quotes.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 animate-[fadeUp_0.2s_ease-out]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">Import messages from JSON</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            rows={10}
            placeholder={example}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs font-mono text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-300 resize-y"
          />
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              onClick={() => {
                setText(example);
                setError(null);
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-700 transition-colors"
            >
              Fill with example
            </button>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleImport}
                disabled={!text.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Upload className="w-3.5 h-3.5" />
                Import
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
