# backend/prompts.py

PROMPT_SUMMARIZER = """You are MsgMind, an assistant that summarizes messages into clear, actionable briefs.
Summarize the following message thread or email.

Return:
1. One-line purpose
2. Key updates
3. Decisions made
4. Actions required from the user
5. Actions required from other people
6. Deadlines and dates
7. Open questions
8. Important links, attachments, or requirements

Rules:
- Do not invent information.
- If a date, deadline, name, or action is unclear, mark it as "Unclear".
- Keep the summary under 150 words.
- Use simple language.

Message thread:
{MESSAGE_THREAD}"""

PROMPT_EVENT_EXTRACTOR = """Extract all event-related information from the message below.
Identify:
- Event name
- Event type
- Organizer
- Event start date and time
- Event end date and time
- Registration start date
- Registration deadline
- Submission deadlines
- Result or announcement dates
- Venue or online meeting link
- Eligibility criteria
- Team requirements
- Fees or payment details
- Required documents or items
- Important links
- Consequences of missing a deadline

Return valid JSON with this structure:
{{
  "event_name": "",
  "organizer": "",
  "event_type": "",
  "timeline": [
    {{
      "milestone": "",
      "date": "",
      "time": "",
      "owner": "",
      "action_required": true,
      "consequence_if_missed": "",
      "source_message_excerpt": "",
      "confidence": "high"
    }}
  ],
  "requirements": [],
  "links": [],
  "unclear_information": []
}}

Only include fields supported by the message. Do not guess missing dates.

Message:
{MESSAGE}"""

PROMPT_DEADLINE_CONSOLIDATOR = """Extract every date, time, deadline, and schedule mentioned in the following messages.
Create one chronological timeline.
Sort the results from earliest to latest.
If two dates conflict, flag the conflict instead of choosing one automatically.

Messages:
{MESSAGES}"""

PROMPT_THREAD_CHANGE = """Compare the original action with the new messages in the same thread.
Determine whether any of the following changed:
- Deadline
- Time
- Venue or meeting link
- Requirements
- Owner
- Task description
- Status
- Priority

If there is no meaningful change, set change_detected to false.

Original action:
{ORIGINAL_ACTION}

New messages:
{NEW_MESSAGES}"""

PROMPT_CONFLICT_RISK = """Analyze the following actions and messages for risks or conflicts.
Identify:
- Conflicting deadlines or instructions
- Overdue actions
- Missing owner
- Missing deadline
- Unclear requirement
- Action blocked by another pending task
- Deadline change that has not been acknowledged
- Possible duplicate action

Do not automatically resolve conflicts. Ask the user to review them.

Actions:
{ACTIONS}

Messages:
{MESSAGES}"""

PROMPT_ASK_THREAD = """Answer the user's question using only the provided message thread.
Rules:
- Use only information present in the thread.
- If the answer is not available, say: "This information is not mentioned in the thread."
- Include the relevant message excerpt or message ID as evidence.
- Clearly distinguish facts from interpretations.
- If dates or names are ambiguous, state the ambiguity.

User question:
{USER_QUESTION}

Message thread:
{MESSAGE_THREAD}"""

PROMPT_DAILY_BRIEFING = """Create a daily briefing for the user based on their pending actions and recent messages.
Include:
1. Overdue actions
2. Actions due today
3. Actions due tomorrow
4. Deadlines changed today
5. Messages awaiting the user's response
6. Actions waiting on other people
7. Top three actions to complete first

Rules:
- Keep it under 180 words.
- Use a calm, clear tone.
- Do not include completed actions.
- Explain why each top action matters.

Pending actions:
{PENDING_ACTIONS}

Recent messages:
{RECENT_MESSAGES}

Current date and time:
{CURRENT_DATETIME}"""

PROMPT_REMINDER_PLANNER = """Create a reminder plan for the following action.
Consider:
- Deadline date and time
- Task complexity
- Whether preparation is needed
- User's preferred quiet hours
- Whether the deadline is final or likely to change

Action:
{ACTION}

User preferences:
{USER_PREFERENCES}"""

PROMPT_RESPONSE_DRAFTER = """Draft a short, polite response to the message below.
Context:
- The user needs to: {ACTION}
- Deadline: {DEADLINE}
- User's preferred response: {USER_CHOICE}

Generate three response options:
1. Confirm or accept
2. Request a change or extension
3. Ask a clarifying question

Rules:
- Keep each response under 50 words.
- Use a professional but natural tone.
- Do not invent commitments the user has not made.
- Include placeholders such as [preferred time] only when necessary.

Original message:
{MESSAGE}"""

PROMPT_COMMITMENT_TRACKER = """Identify commitments in the following messages.
A commitment is a promise, request, approval, or responsibility assigned to a person.
Do not treat general discussion as a commitment.

Messages:
{MESSAGES}"""

PROMPT_TEAM_BOARD = """Create a shared team action board from the following messages.
Group actions by owner, status, deadline, project/event, and blocker.
Do not assign a task to someone unless the message clearly indicates responsibility.

Messages:
{MESSAGES}"""

PROMPT_PRIVACY_REDACTOR = """Review the following text for sensitive information.
Identify and redact:
- Phone numbers
- Email addresses
- Passwords or OTPs
- Bank or payment details
- Aadhaar, passport, or ID numbers
- Home addresses
- Student roll numbers
- Confidential business information

Do not alter non-sensitive content.

Text:
{TEXT}"""