# Project memory

## Product intent & audience

- MsgMind — Smart Message Prioritizer: a SaaS demo app that triages incoming messages across channels (Email, Slack, WhatsApp) into priority tiers and surfaces actionable tasks per conversation thread.
- Target users are busy professionals who need a unified view of what matters and what needs response/review.
- Current scope is a self-contained, front-end-only demo with in-memory state and pre-loaded sample data; no backend or persistence yet.

## Brand personality & voice

- Clean, modern, pragmatic SaaS tone; professional but approachable.
- UI labels are direct and action-oriented (e.g., "Confirm interview slot", "Mark Complete", "View Thread").
- AI reasoning surfaced via subtle "Why this priority?" pills — explanatory, not verbose.

## Visual design & UX direction

- Light mode only; crisp white surfaces on soft slate background (#F8FAFC), subtle borders, rounded cards.
- Clean typography, generous spacing, badge-driven priority hierarchy: Urgent = red, Important = amber, General = gray.
- Layout: fixed top header, stats row, then 60/40 two-column workspace.
- Left column: filter tabs (All / Urgent / Important / General) with colored count badges; message cards with sender, channel tag, timestamp, priority badge, body, and expandable reasoning pill.
- Right column: tabbed Action Center (Pending Actions / Needs Review) plus a Completed section; one action card per thread.
- Action card anatomy: title, priority badge, current deadline, status, evidence quote box, collapsible Update History, and action buttons (Mark Complete, Edit, View Thread).
- Smooth transitions for completed/reopened cards; collapsible logs and modals for editing/viewing threads.
- Components kept modular under `src/components` (e.g., Header, StatsRow, Inbox, ActionPanel, modals); shared UI helpers centralized.
- Icons via lucide-react only; no extra UI/icon packages.

## Decisions, constraints & rationale

- Front-end-only demo: all message, thread, and action-card state lives in React in-memory state — no database/storage layer in this iteration.
- One-card-per-thread rule enforced: follow-up messages in a thread update the existing action card (deadline, status, history) rather than creating duplicates.
- Demo simulator is core to the product story: three one-click scenarios mutate shared state and reflect changes across stats, inbox, and action cards.
  - Deadline Shift: appends a thread message, updates existing card deadline, logs the change in Update History.
  - Conflicting Date: appends a message with conflicting dates, creates a Needs Review (amber) action card.
  - Urgent Promo Noise: appends a fake urgent marketing message that is auto-classified as General with no action card.
- Priority logic distinguishes genuine personal commitments (Urgent/Important) from promotional urgency bait (General).
- "Mark Complete" moves cards out of Pending into a Completed section with a Reopen path.
- Tech stack fixed: Vite + React (JSX) + Tailwind CSS + lucide-react; use `@/` path alias for imports.

## Open questions & assumptions

- Assumed no backend/persistence is needed for the demo; if productionized, need storage, auth, and real channel integrations.
- Priority classification currently rule-based on sample/simulated messages; real AI scoring model and thresholds are unspecified.
- "Import JSON" expected to accept a JSON list of messages to merge into the inbox; exact input schema is assumed and not yet formalized.
- No edit/validation flow for manually entered deadlines beyond the Edit modal; needs review conflict resolution assumes a confirmed deadline step.