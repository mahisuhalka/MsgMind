import { useState } from 'react';
import {
  X,
  Upload,
  FileJson,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Braces,
} from 'lucide-react';
import type { Message, Priority } from '@/types';

interface Props {
  onClose: () => void;
  onImport: (
    messages: {
      sender: string;
      channel: Message['channel'];
      text: string;
      priority?: Priority;
    }[]
  ) => void;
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
        (
          it: unknown
        ): it is {
          sender: string;
          channel: Message['channel'];
          text: string;
          priority?: Priority;
        } =>
          typeof it === 'object' &&
          it !== null &&
          typeof (it as { text?: unknown }).text === 'string' &&
          (it as { text: string }).text.length > 0
      );

      if (valid.length === 0) {
        setError(
          'No valid messages found. Each item needs at least a "text" field.'
        );
        return;
      }

      onImport(valid);
      onClose();
    } catch {
      setError('That does not look like valid JSON. Check commas and quotes.');
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#171526]/40 p-4 backdrop-blur-[5px]">
      <div className="relative w-full max-w-xl overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-[0_24px_90px_rgba(31,25,57,0.20)] animate-[fadeUp_0.2s_ease-out]">

        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#efedf3] px-6 py-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-[#f0edfb] text-[#7565c9]">
              <FileJson size={21} />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold tracking-tight text-[#29283a]">
                  Import messages
                </h3>
                <span className="rounded-full border border-[#e8e2fb] bg-[#f6f3ff] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#7565c9]">
                  JSON
                </span>
              </div>
              <p className="mt-1 text-xs text-[#858397]">
                Bring your conversations into MsgMind.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#eeedf2] text-[#77758a] transition hover:border-[#ddd8ec] hover:bg-[#f7f6fa] hover:text-[#353349]"
          >
            <X size={17} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">

          {/* Info banner */}
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#e8e2fa] bg-[#f8f6ff] p-3.5">
            <div className="mt-0.5 text-[#7565c9]">
              <Sparkles size={16} />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#51458d]">
                Import your message data
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#817b9d]">
                Paste a JSON array or a single message object below. Messages
                must contain a non-empty text field.
              </p>
            </div>
          </div>

          {/* Editor heading */}
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Braces size={14} className="text-[#7565c9]" />
              <label
                htmlFor="json-import-input"
                className="text-xs font-semibold text-[#454357]"
              >
                JSON input
              </label>
            </div>

            <span className="text-[10px] font-medium text-[#aaa7b6]">
              application/json
            </span>
          </div>

          {/* JSON Editor */}
          <div className="overflow-hidden rounded-xl border border-[#e8e6ee] bg-[#faf9fc] transition focus-within:border-[#b9aceb] focus-within:ring-4 focus-within:ring-[#7565c9]/[0.07]">
            <div className="flex items-center gap-1.5 border-b border-[#eeedf3] bg-[#f5f4f8] px-3.5 py-2.5">
              <span className="h-2 w-2 rounded-full bg-[#e5a3a0]" />
              <span className="h-2 w-2 rounded-full bg-[#e8c58b]" />
              <span className="h-2 w-2 rounded-full bg-[#9ac9aa]" />
              <span className="ml-2 text-[10px] font-medium text-[#9996a8]">
                messages.json
              </span>
            </div>

            <textarea
              id="json-import-input"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
              rows={10}
              spellCheck={false}
              placeholder={example}
              className="w-full resize-y bg-transparent px-4 py-4 font-mono text-[11px] leading-[1.9] text-[#514d68] outline-none placeholder:text-[#b0adba] sm:text-xs"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#f3dddd] bg-[#fff8f7] px-3.5 py-3">
              <AlertCircle
                size={15}
                className="mt-0.5 shrink-0 text-[#d16f6f]"
              />
              <p className="text-xs leading-relaxed text-[#a75e5e]">
                {error}
              </p>
            </div>
          )}

          {/* Format helper */}
          <div className="mt-4 flex items-start gap-2.5">
            <CheckCircle2
              size={14}
              className="mt-0.5 shrink-0 text-[#8b9e91]"
            />
            <p className="text-[11px] leading-relaxed text-[#9290a2]">
              Supported fields include <code className="rounded bg-[#f3f1f7] px-1 py-0.5 text-[#7565c9]">sender</code>,{' '}
              <code className="rounded bg-[#f3f1f7] px-1 py-0.5 text-[#7565c9]">channel</code>,{' '}
              <code className="rounded bg-[#f3f1f7] px-1 py-0.5 text-[#7565c9]">text</code> and{' '}
              <code className="rounded bg-[#f3f1f7] px-1 py-0.5 text-[#7565c9]">priority</code>.
            </p>
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#efedf3] pt-4">
            <button
              onClick={() => {
                setText(example);
                setError(null);
              }}
              className="text-xs font-semibold text-[#7565c9] transition hover:text-[#5948ad]"
            >
              Load example JSON
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="rounded-xl border border-[#e8e6ee] bg-white px-4 py-2.5 text-xs font-semibold text-[#626075] transition hover:border-[#d8d3e6] hover:bg-[#f8f7fa]"
              >
                Cancel
              </button>

              <button
                onClick={handleImport}
                disabled={!text.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#7565c9] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_3px_10px_rgba(117,101,201,0.2)] transition hover:bg-[#6655b8] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Upload size={14} />
                Import messages
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}