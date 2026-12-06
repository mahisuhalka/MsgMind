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
      <div className="absolute inset-0 bg-night/50" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Import messages" className="surface relative w-full max-w-lg p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Import messages</h2>
          <button onClick={onClose} aria-label="Close" className="btn btn-quiet px-2"><X className="h-4 w-4" /></button>
        </div>
        <p className="text-sm text-ink-muted">Paste JSON. Each message needs a “text” field.</p>
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          rows={11}
          placeholder={example}
          aria-label="Messages as JSON"
          className="field mt-3 resize-y bg-canvas font-mono text-xs leading-relaxed"
        />
        {error && <p className="mt-2 text-sm text-urgent">{error}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button onClick={() => { setText(example); setError(null); }} className="btn btn-sm btn-quiet">Use example</button>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button onClick={handleImport} disabled={!text.trim()} className="btn btn-primary">
              <Upload className="h-4 w-4" />
              Import messages
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
