# backend/features.py
import os
import re
from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel

try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None
    types = None

from prompts import (
    PROMPT_ASK_THREAD,
    PROMPT_COMMITMENT_TRACKER,
    PROMPT_CONFLICT_RISK,
    PROMPT_DAILY_BRIEFING,
    PROMPT_DEADLINE_CONSOLIDATOR,
    PROMPT_EVENT_EXTRACTOR,
    PROMPT_PRIVACY_REDACTOR,
    PROMPT_REMINDER_PLANNER,
    PROMPT_RESPONSE_DRAFTER,
    PROMPT_SUMMARIZER,
    PROMPT_TEAM_BOARD,
    PROMPT_THREAD_CHANGE,
)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
MODEL_NAME = "gemini-2.5-flash"


class SummaryResponse(BaseModel):
    one_line_purpose: str
    key_updates: List[str]
    decisions_made: List[str]
    user_actions_required: List[str]
    others_actions_required: List[str]
    deadlines_and_dates: List[str]
    open_questions: List[str]
    links_and_requirements: List[str]


class EventMilestone(BaseModel):
    milestone: str
    date: str
    time: str
    owner: str
    action_required: bool
    consequence_if_missed: str
    source_message_excerpt: str
    confidence: str


class EventExtractionResponse(BaseModel):
    event_name: str
    organizer: str
    event_type: str
    timeline: List[EventMilestone]
    requirements: List[str]
    links: List[str]
    unclear_information: List[str]


class ConsolidatedDeadlineItem(BaseModel):
    date_time: str
    event_or_task: str
    item_type: str
    owner: str
    related_action: str
    source_excerpt: str
    confidence: str
    has_conflict: bool = False
    conflict_note: str = ""


class DeadlineConsolidationResponse(BaseModel):
    timeline: List[ConsolidatedDeadlineItem]


class ThreadChangeResponse(BaseModel):
    change_detected: bool
    changed_fields: List[str]
    old_summary: str
    new_summary: str
    reason: str
    source_message_excerpt: str
    confidence: str


class RiskIssue(BaseModel):
    issue_type: str
    affected_action: str
    explanation: str
    evidence: str
    suggested_user_action: str
    severity: str


class ConflictRiskResponse(BaseModel):
    issues: List[RiskIssue]


class AskThreadResponse(BaseModel):
    answer: str
    evidence_excerpt: str
    is_ambiguous: bool
    ambiguity_note: str = ""


class DailyBriefingResponse(BaseModel):
    overdue_actions: List[str]
    due_today: List[str]
    due_tomorrow: List[str]
    deadlines_changed_today: List[str]
    awaiting_user_response: List[str]
    waiting_on_others: List[str]
    top_three_priorities: List[str]


class ReminderPlanResponse(BaseModel):
    reminder_time: str
    reminder_type: str
    reminder_message: str
    reason_for_timing: str
    priority_level: str


class DraftReplyOption(BaseModel):
    option_type: str
    draft_text: str


class DraftRepliesResponse(BaseModel):
    options: List[DraftReplyOption]


class CommitmentItem(BaseModel):
    description: str
    person_responsible: str
    deadline: str
    status: str
    source_excerpt: str
    commitment_type: str
    confidence: str


class CommitmentTrackerResponse(BaseModel):
    commitments: List[CommitmentItem]


class TeamBoardItem(BaseModel):
    task: str
    owner: str
    deadline: str
    status: str
    project_or_event: str
    blocker: str
    missing_information: str
    suggested_next_step: str


class TeamBoardResponse(BaseModel):
    items: List[TeamBoardItem]


class RedactionResponse(BaseModel):
    redacted_text: str
    detected_sensitive_items: List[str]
    risk_level: str


def _run_structured(prompt: str, schema: type[BaseModel]) -> Optional[BaseModel]:
    if not GEMINI_API_KEY or genai is None or types is None:
        return None
    try:
        client = genai.Client(api_key=GEMINI_API_KEY)
        res = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=schema,
                temperature=0.1,
            ),
        )
        return schema.model_validate_json(res.text)
    except Exception:
        return None


def summarize_thread(thread_text: str) -> SummaryResponse:
    res = _run_structured(PROMPT_SUMMARIZER.format(MESSAGE_THREAD=thread_text), SummaryResponse)
    if res:
        return res
    lines = [l.strip() for l in thread_text.splitlines() if l.strip()]
    return SummaryResponse(
        one_line_purpose=lines[0][:120] if lines else "Message thread summary",
        key_updates=lines[:3],
        decisions_made=["Unclear"],
        user_actions_required=["Review thread details"],
        others_actions_required=["Unclear"],
        deadlines_and_dates=["Unclear"],
        open_questions=["Unclear"],
        links_and_requirements=re.findall(r"https?://\S+", thread_text),
    )


def extract_event_timeline(message_text: str) -> EventExtractionResponse:
    res = _run_structured(PROMPT_EVENT_EXTRACTOR.format(MESSAGE=message_text), EventExtractionResponse)
    if res:
        return res
    links = re.findall(r"https?://\S+", message_text)
    dates = re.findall(r"\b(?:\d{1,2}\s+[A-Za-z]{3,9}|\d{1,2}/\d{1,2}/\d{2,4}|today|tomorrow)\b", message_text, re.I)
    return EventExtractionResponse(
        event_name=message_text[:60],
        organizer="Unclear",
        event_type="Event / Schedule",
        timeline=[
            EventMilestone(
                milestone="Mentioned schedule",
                date=d,
                time="Unclear",
                owner="User",
                action_required=True,
                consequence_if_missed="Unclear",
                source_message_excerpt=message_text[:120],
                confidence="medium",
            )
            for d in dates[:4]
        ],
        requirements=[],
        links=links,
        unclear_information=["Full event metadata requires Gemini API key"],
    )


def consolidate_deadlines(messages_blob: str) -> DeadlineConsolidationResponse:
    res = _run_structured(PROMPT_DEADLINE_CONSOLIDATOR.format(MESSAGES=messages_blob), DeadlineConsolidationResponse)
    return res or DeadlineConsolidationResponse(timeline=[])


def detect_thread_change(original_action: str, new_messages: str) -> ThreadChangeResponse:
    res = _run_structured(
        PROMPT_THREAD_CHANGE.format(ORIGINAL_ACTION=original_action, NEW_MESSAGES=new_messages),
        ThreadChangeResponse,
    )
    return res or ThreadChangeResponse(
        change_detected=False,
        changed_fields=[],
        old_summary="",
        new_summary="",
        reason="No automated change detected",
        source_message_excerpt=new_messages[:120],
        confidence="low",
    )


def detect_conflicts_and_risks(actions_blob: str, messages_blob: str) -> ConflictRiskResponse:
    res = _run_structured(
        PROMPT_CONFLICT_RISK.format(ACTIONS=actions_blob, MESSAGES=messages_blob),
        ConflictRiskResponse,
    )
    return res or ConflictRiskResponse(issues=[])


def ask_thread(question: str, thread_text: str) -> AskThreadResponse:
    res = _run_structured(
        PROMPT_ASK_THREAD.format(USER_QUESTION=question, MESSAGE_THREAD=thread_text),
        AskThreadResponse,
    )
    return res or AskThreadResponse(
        answer="This information could not be parsed without an active LLM key; check the quoted thread excerpt.",
        evidence_excerpt=thread_text[:160],
        is_ambiguous=True,
        ambiguity_note="Offline fallback active.",
    )


def generate_daily_briefing(actions_blob: str, messages_blob: str) -> DailyBriefingResponse:
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    res = _run_structured(
        PROMPT_DAILY_BRIEFING.format(
            PENDING_ACTIONS=actions_blob,
            RECENT_MESSAGES=messages_blob,
            CURRENT_DATETIME=now_str,
        ),
        DailyBriefingResponse,
    )
    return res or DailyBriefingResponse(
        overdue_actions=[],
        due_today=[],
        due_tomorrow=[],
        deadlines_changed_today=[],
        awaiting_user_response=[],
        waiting_on_others=[],
        top_three_priorities=["Review pending items in Action Center"],
    )


def plan_smart_reminder(action_blob: str, prefs: str = "Quiet hours: 11 PM - 7 AM") -> ReminderPlanResponse:
    res = _run_structured(
        PROMPT_REMINDER_PLANNER.format(ACTION=action_blob, USER_PREFERENCES=prefs),
        ReminderPlanResponse,
    )
    return res or ReminderPlanResponse(
        reminder_time="2 hours before deadline",
        reminder_type="preparation",
        reminder_message=f"Upcoming action: {action_blob[:80]}",
        reason_for_timing="Standard buffer before due time",
        priority_level="normal",
    )


def draft_responses(action: str, deadline: str, choice: str, message_text: str) -> DraftRepliesResponse:
    res = _run_structured(
        PROMPT_RESPONSE_DRAFTER.format(
            ACTION=action,
            DEADLINE=deadline or "unspecified deadline",
            USER_CHOICE=choice or "polite and concise",
            MESSAGE=message_text,
        ),
        DraftRepliesResponse,
    )
    return res or DraftRepliesResponse(
        options=[
            DraftReplyOption(option_type="confirm", draft_text="Got it, thank you! I will complete this before the deadline."),
            DraftReplyOption(option_type="request_change", draft_text="Thanks for sharing. Could we shift the timeline to [preferred time]?"),
            DraftReplyOption(option_type="clarify", draft_text="Could you please clarify the exact requirements and submission format?"),
        ]
    )


def track_commitments(messages_blob: str) -> CommitmentTrackerResponse:
    res = _run_structured(PROMPT_COMMITMENT_TRACKER.format(MESSAGES=messages_blob), CommitmentTrackerResponse)
    return res or CommitmentTrackerResponse(commitments=[])


def build_team_board(messages_blob: str) -> TeamBoardResponse:
    res = _run_structured(PROMPT_TEAM_BOARD.format(MESSAGES=messages_blob), TeamBoardResponse)
    return res or TeamBoardResponse(items=[])


import re

def redact_sensitive_text(text: str) -> dict:
    detected = []
    redacted = text

    # 1. Emails
    if re.search(r"[\w.-]+@[\w.-]+\.\w+", redacted):
        detected.append("Email address")
        redacted = re.sub(r"[\w.-]+@[\w.-]+\.\w+", "[REDACTED_EMAIL]", redacted)

    # 2. International & local phone numbers (e.g. +91 98765 43210, 9876543210, 555-123-4567)
    phone_pattern = r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)\d{3,5}[\s.-]?\d{4}\b"
    if re.search(phone_pattern, redacted):
        detected.append("Phone number")
        redacted = re.sub(phone_pattern, "[REDACTED_PHONE]", redacted)

    # 3. API keys / Bearer tokens
    token_pattern = r"\b(?:sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,})\b"
    if re.search(token_pattern, redacted):
        detected.append("API key / token")
        redacted = re.sub(token_pattern, "[REDACTED_TOKEN]", redacted)

    # 4. OTPs / PINs / 4-6 digit codes (especially near OTP/PIN/code or standalone 4-6 digits)
    otp_pattern = r"\b\d{4,6}\b"
    if re.search(otp_pattern, redacted):
        detected.append("OTP / PIN")
        redacted = re.sub(otp_pattern, "[REDACTED_CODE]", redacted)

    risk_level = "high" if len(detected) >= 2 else ("medium" if len(detected) == 1 else "low")

    return {
        "redacted_text": redacted,
        "detected_sensitive_items": detected,
        "risk_level": risk_level,
    }