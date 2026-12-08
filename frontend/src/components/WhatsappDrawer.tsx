import React, { useState } from "react";
import JSZip from "jszip";

export interface ChatMessage {
  id: string;
  sender: string;
  timestamp: string;
  text: string;
  isMe?: boolean;
}

export interface WhatsAppChat {
  id: string;
  name: string;
  isGroup: boolean;
  unread?: number;
  messages: ChatMessage[];
}

export interface ExtractedItem {
  id: string;
  type: "deadline" | "commitment" | "decision";
  title: string;
  owner?: string;
  due?: string;
  sourceMessageId: string;
  quote: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  chats: WhatsAppChat[];
  onImportChat: (chat: WhatsAppChat) => void;
  onAddActionToMsgMind: (item: ExtractedItem, chatName: string) => void;
}

function parseWhatsAppTxt(rawText: string, fileName: string): WhatsAppChat {
  const lines = rawText.split(/\r?\n/);
  const messages: ChatMessage[] = [];

  // Supports "12/08/26, 2:15 PM - Sender: Text" and "[12/08/26, 14:15:02] Sender: Text"
  const lineRegex =
    /^\[?(\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?)\]?\s*-?\s*([^:]+):\s*(.*)$/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;

    const match = line.match(lineRegex);
    if (match) {
      messages.push({
        id: `zip-${Date.now()}-${i}`,
        timestamp: match[1].trim(),
        sender: match[2].trim(),
        text: match[3].trim(),
      });
    } else if (messages.length > 0) {
      messages[messages.length - 1].text += `\n${line.trim()}`;
    } else {
      messages.push({
        id: `zip-${Date.now()}-${i}`,
        timestamp: "Export",
        sender: "Member",
        text: line.trim(),
      });
    }
  }

  const cleanName = fileName
    .replace(/^WhatsApp Chat with\s*/i, "")
    .replace(/\.(zip|txt)$/i, "")
    .trim();

  return {
    id: `wa-zip-${Date.now()}`,
    name: cleanName || "Exported WhatsApp Chat",
    isGroup: true,
    messages,
  };
}

export const WhatsAppDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  chats,
  onImportChat,
  onAddActionToMsgMind,
}) => {
  const [activeChatId, setActiveChatId] = useState<string>(chats[0]?.id ?? "");
  const [rawPaste, setRawPaste] = useState("");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedItem[]>([]);
  const [loadingExtract, setLoadingExtract] = useState(false);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeChat = chats.find((c) => c.id === activeChatId) ?? chats[0];

  const handleZipOrTxtUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadStatus(null);

    try {
      let textContent = "";

      if (file.name.toLowerCase().endsWith(".zip")) {
        const zip = await JSZip.loadAsync(file);
        const txtEntry = Object.values(zip.files).find(
          (entry) => !entry.dir && entry.name.toLowerCase().endsWith(".txt")
        );
        if (!txtEntry) {
          setUploadStatus("No .txt chat transcript found inside that .zip file.");
          e.target.value = "";
          return;
        }
        textContent = await txtEntry.async("string");
      } else {
        textContent = await file.text();
      }

      const parsedChat = parseWhatsAppTxt(textContent, file.name);
      onImportChat(parsedChat);
      setActiveChatId(parsedChat.id);
      setExtracted([]);
      setUploadStatus(
        `Loaded ${parsedChat.messages.length} messages from "${parsedChat.name}".`
      );
    } catch {
      setUploadStatus("Could not read file. Try a valid WhatsApp .zip or .txt export.");
    } finally {
      e.target.value = "";
    }
  };

  const parsePastedChat = () => {
    if (!rawPaste.trim()) return;
    const lines = rawPaste
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const parsedMessages: ChatMessage[] = lines.map((line, idx) => {
      const match = line.match(/^([^–-]+?)\s*[-–:]\s*([^:]+):\s*(.+)$/);
      if (match) {
        return {
          id: `m-${Date.now()}-${idx}`,
          timestamp: match[1].trim(),
          sender: match[2].trim(),
          text: match[3].trim(),
        };
      }
      const colonSplit = line.match(/^([^:]{1,30}):\s*(.+)$/);
      if (colonSplit) {
        return {
          id: `m-${Date.now()}-${idx}`,
          timestamp: "Today",
          sender: colonSplit[1].trim(),
          text: colonSplit[2].trim(),
        };
      }
      return {
        id: `m-${Date.now()}-${idx}`,
        timestamp: "Today",
        sender: "Member",
        text: line,
      };
    });

    const newChat: WhatsAppChat = {
      id: `wa-${Date.now()}`,
      name: "Imported WhatsApp Group",
      isGroup: true,
      messages: parsedMessages,
    };

    onImportChat(newChat);
    setActiveChatId(newChat.id);
    setRawPaste("");
    setShowPasteBox(false);
    setExtracted([]);
    setUploadStatus(`Loaded ${parsedMessages.length} pasted messages.`);
  };

  const handleExtractKeyItems = async () => {
    if (!activeChat) return;
    setLoadingExtract(true);
    try {
      const res = await fetch("http://localhost:8000/api/whatsapp/extract-key-items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: activeChat.id,
          chat_name: activeChat.name,
          messages: activeChat.messages,
        }),
      });
      const data = await res.json();
      setExtracted(data.items ?? []);
    } catch {
      setExtracted([]);
    } finally {
      setLoadingExtract(false);
    }
  };

  const jumpToMessage = (msgId: string) => {
    setHighlightedMsgId(msgId);
    const el = document.getElementById(`wa-msg-${msgId}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-4xl flex-col bg-[#efeae2] shadow-2xl">
        {/* WhatsApp-style Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#008069] px-4 py-3 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-sm font-bold">
              WA
            </span>
            <div>
              <div className="text-sm font-semibold">WhatsApp Workspace</div>
              <div className="text-xs text-emerald-100">
                Spot deadlines, promises &amp; decisions buried in long group chats
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/25">
              Upload .zip / .txt
              <input
                type="file"
                accept=".zip,.txt"
                className="hidden"
                onChange={handleZipOrTxtUpload}
              />
            </label>
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/25"
            >
              + Paste Chat
            </button>
            <button
              type="button"
              onClick={handleExtractKeyItems}
              disabled={loadingExtract || !activeChat}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#008069] hover:bg-emerald-50 disabled:opacity-60"
            >
              {loadingExtract ? "Scanning..." : "Scan Missed Items"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-white/90 hover:bg-white/15"
            >
              Close ✕
            </button>
          </div>
        </div>

        {/* Upload / Import Status Banner */}
        {uploadStatus && (
          <div className="flex items-center justify-between border-b border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs text-emerald-900">
            <span>{uploadStatus}</span>
            <button
              type="button"
              onClick={() => setUploadStatus(null)}
              className="text-[11px] font-semibold text-emerald-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Optional Paste Box for Long Group Chats */}
        {showPasteBox && (
          <div className="border-b border-slate-200 bg-white p-3">
            <textarea
              rows={4}
              value={rawPaste}
              onChange={(e) => setRawPaste(e.target.value)}
              placeholder="Paste exported WhatsApp group chat lines here (e.g., Rohan: Final PPT needs to be uploaded by 6 PM today)..."
              className="w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-800 focus:border-[#008069] focus:outline-none"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteBox(false)}
                className="rounded px-3 py-1 text-xs text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={parsePastedChat}
                className="rounded bg-[#008069] px-3 py-1 text-xs font-semibold text-white hover:bg-[#006d59]"
              >
                Load Thread
              </button>
            </div>
          </div>
        )}

        {/* Main Split: Left Chat List + Right Chat Thread & Missed-Items Strip */}
        <div className="flex min-h-0 flex-1">
          {/* Chat Sidebar */}
          <div className="w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white">
            {chats.map((chat) => {
              const lastMsg = chat.messages[chat.messages.length - 1];
              const active = chat.id === activeChat?.id;
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => {
                    setActiveChatId(chat.id);
                    setExtracted([]);
                  }}
                  className={`flex w-full flex-col border-b border-slate-100 px-3.5 py-3 text-left transition ${
                    active ? "bg-[#f0f2f5]" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {chat.name}
                    </span>
                    {!!chat.unread && (
                      <span className="rounded-full bg-[#25d366] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {chat.unread}
                      </span>
                    )}
                  </div>
                  <span className="mt-0.5 truncate text-xs text-slate-500">
                    {lastMsg ? `${lastMsg.sender}: ${lastMsg.text}` : "No messages"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Pane */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Active Chat Header */}
            {activeChat && (
              <div className="flex items-center justify-between border-b border-slate-200 bg-[#f0f2f5] px-4 py-2.5">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{activeChat.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {activeChat.messages.length} messages in thread
                  </div>
                </div>
              </div>
            )}

            {/* Extracted "Key / Missed Items" Panel */}
            {extracted.length > 0 && (
              <div className="max-h-56 overflow-y-auto border-b border-amber-200 bg-amber-50/95 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-amber-900">
                    Missed Signals Found ({extracted.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setExtracted([])}
                    className="text-xs text-amber-800 hover:underline"
                  >
                    Hide
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {extracted.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-amber-200/80 bg-white p-2.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-700">
                          {item.type}
                        </span>
                        {item.due && (
                          <span className="text-[11px] font-medium text-rose-600">
                            Due: {item.due}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-slate-900">{item.title}</div>
                      {item.owner && (
                        <div className="text-[11px] text-slate-500">Owner: {item.owner}</div>
                      )}
                      <div className="mt-1.5 flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => jumpToMessage(item.sourceMessageId)}
                          className="text-[11px] font-medium text-[#008069] hover:underline"
                        >
                          Jump to quote ↗
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddActionToMsgMind(item, activeChat.name)}
                          className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-slate-800"
                        >
                          + Action
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Chat Bubbles */}
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {activeChat?.messages.map((msg) => {
                const isHighlighted = highlightedMsgId === msg.id;
                return (
                  <div
                    key={msg.id}
                    id={`wa-msg-${msg.id}`}
                    className={`flex ${msg.isMe ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-lg px-3 py-2 text-xs shadow-sm transition ${
                        msg.isMe ? "bg-[#d9fdd3] text-slate-900" : "bg-white text-slate-900"
                      } ${isHighlighted ? "ring-2 ring-amber-500" : ""}`}
                    >
                      {!msg.isMe && activeChat.isGroup && (
                        <div className="mb-0.5 text-[11px] font-semibold text-[#008069]">
                          {msg.sender}
                        </div>
                      )}
                      <div className="whitespace-pre-line leading-relaxed">{msg.text}</div>
                      <div className="mt-1 text-right text-[10px] text-slate-400">
                        {msg.timestamp}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};