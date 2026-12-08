import base64
import json
import os
from fastapi import FastAPI
from uuid import uuid4
import re
import html
from datetime import datetime, timezone
from typing import Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from pydantic import BaseModel

try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None
    types = None

app = FastAPI(title="MsgMind Backend")


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

GMAIL_SCOPES = ["https://www.googleapis.com/auth/gmail.readonly"]
WHATSAPP_VERIFY_TOKEN = os.getenv("WHATSAPP_VERIFY_TOKEN", "msgmind_verify_123")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")


class UnifiedMessage(BaseModel):
    id: str
    source: str
    sender: str
    thread_id: str
    text: str
    timestamp: str
    category: str = "general"  # urgent | important | general
    reason: str = ""
    evidence_quote: str = ""


class ActionCard(BaseModel):
    id: str
    thread_id: str
    title: str
    deadline: Optional[str] = None
    status: str = "pending"  # pending | needs_review | completed
    priority: str = "important"  # urgent | important | general
    evidence_quote: str = ""
    source_message_ids: List[str] = []
    history: List[str] = []


class ExtractionResult(BaseModel):
    category: str
    reason: str
    evidence_quote: str
    has_action: bool
    action_title: str = ""
    deadline: str = ""
    needs_review: bool = False
    review_reason: str = ""


MESSAGES: List[UnifiedMessage] = []
SEEN_IDS = set()
ACTIONS_BY_THREAD: Dict[str, ActionCard] = {}


def clean_email_text(raw: str) -> str:
    # Remove <style> and <script> blocks completely before stripping tags
    text = re.sub(r"<(style|script)[^>]*>.*?</\1>", " ", raw, flags=re.IGNORECASE | re.DOTALL)
    # Replace block/line-break tags with spaces
    text = re.sub(r"<br\s*/?>|</p>|</div>|</tr>|</li>", " ", text, flags=re.IGNORECASE)
    # Strip remaining HTML tags
    text = re.sub(r"<[^>]+>", " ", text)
    # Decode HTML entities (&nbsp;, &amp;, &#39;, etc.)
    text = html.unescape(text)
    # Strip markdown asterisks like *ASTRA*
    text = re.sub(r"\*([^*]+)\*", r"\1", text)
    # Collapse whitespace
    text = re.sub(r"\s+", " ", text).strip()
    return text


def extract_plain_text(payload: dict) -> str:
    # 1. Recursively prefer text/plain over text/html
    def find_part(node: dict, target_mime: str) -> str:
        if node.get("mimeType") == target_mime and node.get("body", {}).get("data"):
            decoded = base64.urlsafe_b64decode(node["body"]["data"].encode("utf-8"))
            return decoded.decode("utf-8", errors="ignore").strip()
        for part in node.get("parts", []):
            found = find_part(part, target_mime)
            if found:
                return found
        return ""

    plain = find_part(payload, "text/plain")
    if plain:
        return plain
    return find_part(payload, "text/html")

@app.get("/sync/gmail")
def sync_gmail(max_results: int = 15, days: int = 7):
    service = get_gmail_service()
    if service is None:
        return {
            "status": "setup_needed",
            "message": "Put credentials.json in this folder to connect Gmail.",
            "added": 0,
        }

    results = (
        service.users()
        .messages()
        .list(userId="me", labelIds=["INBOX"], q=f"newer_than:{days}d", maxResults=max_results)
        .execute()
    )
    items = results.get("messages", [])
    added_count = 0

    for item in items:
        msg_id = item["id"]
        if f"gmail_{msg_id}" in SEEN_IDS:
            continue

        full_msg = service.users().messages().get(userId="me", id=msg_id, format="full").execute()
        headers = full_msg.get("payload", {}).get("headers", [])
        sender = next((h["value"] for h in headers if h["name"].lower() == "from"), "Unknown Sender")
        subject = next((h["value"] for h in headers if h["name"].lower() == "subject"), "")
        snippet = full_msg.get("snippet", "")
        body_text = extract_plain_text(full_msg.get("payload", {})) or snippet
        combined_text = clean_email_text(f"{subject} — {body_text}".strip(" —"))

        created = add_message(
            UnifiedMessage(
                id=f"gmail_{msg_id}",
                source="gmail",
                sender=sender,
                thread_id=f"gmail_{full_msg.get('threadId', msg_id)}",
                text=combined_text[:1000],
                timestamp=datetime.now(timezone.utc).isoformat(),
            )
        )
        if created:
            added_count += 1

    return {"status": "ok", "added": added_count, "total": len(MESSAGES), "days": days}

import os
from fastapi import FastAPI

@app.post("/auth/switch-gmail")
def switch_gmail_account():
    # 1. Remove active user token so Google prompts for account selection
    if os.path.exists("token.json"):
        os.remove("token.json")

    # 2. Clear previous account's in-memory messages & actions so the dashboard starts fresh
    MESSAGES.clear()
    SEEN_IDS.clear()
    ACTIONS_BY_THREAD.clear()

    # 3. Trigger fresh OAuth login + sync for the newly chosen account
    result = sync_gmail()
    return {"status": "switched", "sync": result}


def fallback_extract(msg: UnifiedMessage) -> ExtractionResult:
    cleaned = clean_email_text(msg.text)
    lower = cleaned.lower()
    sender_lower = msg.sender.lower()
    first_sentence = re.split(r"(?<=[.!?])\s+", cleaned)[0][:160]

    # 1. Distinguish REGISTERED commitments from unrequested event/contest ads
    registered_proof = [
        "you are registered", "registration confirmed", "your submission",
        "round 2", "shortlisted", "team id", "application received",
        "thank you for registering", "submission deadline for your",
    ]
    is_registered = any(p in lower for p in registered_proof)

    promo_or_event_words = [
        "sale", "discount", "% off", "unsubscribe", "offer ends", "limited time deal",
        "dear students", "greetings from", "we are excited to announce",
        "register now", "registrations open", "apply today", "apply now",
        "rewards worth", "win prizes", "creator challenge", "problem-solving challenge",
        "hackathon", "webinar", "bootcamp", "participate now",
    ]
    is_bulk_sender = any(tag in sender_lower for tag in ["noreply@", "no-reply@", "newsletter@", ".news", "marketing@"])

    if not is_registered and (any(w in lower for w in promo_or_event_words) or is_bulk_sender):
        return ExtractionResult(
            category="general",
            reason="Promotional event invite or newsletter without prior registration/commitment.",
            evidence_quote=first_sentence,
            has_action=False,
        )

    # 2. Filter social media notification stubs & casual low-stakes favors (likes/upvotes)
    is_social_stub = (
        "linkedin.com" in sender_lower
        or "just messaged you" in lower
        or "you have 1 new message" in lower
    )
    casual_favor_words = ["like my project", "like one of", "upvote", "vote for my", "support my post", "endorse"]
    if is_social_stub or any(w in lower for w in casual_favor_words):
        return ExtractionResult(
            category="general",
            reason="Social notification stub or casual peer favor — no formal obligation.",
            evidence_quote=first_sentence,
            has_action=False,
        )

    # 3. Real deadline & conflict detection (only flag needs_review when ACTUAL conflicting/uncertain timing exists)
    conflict_words = ["maybe", "not sure", "check if", "tentative", "or maybe", "conflict", "rescheduled", "shifted"]
    has_conflict = any(w in lower for w in conflict_words)

    all_dates = re.findall(
        r"\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b",
        lower,
    )
    unique_dates = list(dict.fromkeys(all_dates))
    deadline_str = unique_dates[0].upper() if unique_dates else ""
    if len(unique_dates) >= 2:
        has_conflict = True

    urgent_words = ["today", "asap", "urgent", "deadline", "by 5", "by 6", "by 7", "interview", "due", "tonight"]
    important_words = ["meeting", "review", "submit", "confirm", "report", "tomorrow", "monday", "tuesday", "wednesday", "thursday", "friday"]
    has_action = any(w in lower for w in ["confirm", "submit", "review", "send", "prepare", "reply", "complete", "fix", "push"])

    if any(w in lower for w in urgent_words):
        category = "urgent"
        reason = "Direct time-sensitive deadline or commitment."
    elif any(w in lower for w in important_words) or has_action:
        category = "important"
        reason = "Actionable task, meeting, or direct follow-up."
    else:
        category = "general"
        reason = "Informational update without immediate action required."

    return ExtractionResult(
        category=category,
        reason=reason,
        evidence_quote=first_sentence,
        has_action=has_action or bool(deadline_str),
        action_title=first_sentence[:80] if (has_action or deadline_str) else "",
        deadline=deadline_str,
        needs_review=has_conflict,
        review_reason="Conflicting or tentative timing detected in thread." if has_conflict else "",
    )


def ai_extract(msg: UnifiedMessage) -> ExtractionResult:
    if not GEMINI_API_KEY or genai is None or types is None:
        return fallback_extract(msg)

    try:
        client = genai.Client(api_key=GEMINI_API_KEY)
        prompt = (
            "You are MsgMind, a strict personal commitment and message prioritizer. Analyze this message and return JSON.\n"
            "Strict Rules:\n"
            "1. category must be 'urgent', 'important', or 'general'.\n"
            "2. EVENT & PROMO FILTER: Unrequested event invites, hackathons, contests, newsletters, or ads (e.g. 'Apply Today!', 'Register Now', 'Rewards Worth...', noreply@unstop.news) MUST be 'general' with has_action=false — NEVER 'urgent' or 'important', unless the email proves the user ALREADY registered/submitted (e.g. 'You are registered', 'Round 2 submission').\n"
            "3. SOCIAL & CASUAL FILTER: LinkedIn notification stubs ('Abhinav just messaged you — You have 1 new message') or casual peer favors ('please like my project') MUST be 'general' with has_action=false.\n"
            "4. ACTION CARDS: Only set has_action=true when there is a real personal deliverable, meeting, interview, or direct obligation.\n"
            "5. NEEDS REVIEW: Set needs_review=true ONLY when two different dates/times conflict or a deadline is explicitly uncertain/tentative — NEVER when there is simply no deadline.\n"
            "6. evidence_quote must be a short exact quote from the message.\n\n"
            f"Sender: {msg.sender}\n"
            f"Text: {msg.text}"
        )
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ExtractionResult,
                temperature=0.1,
            ),
        )
        return ExtractionResult.model_validate_json(response.text)
    except Exception:
        return fallback_extract(msg)


def apply_extraction_to_state(msg: UnifiedMessage):
    ext = ai_extract(msg)
    msg.category = ext.category if ext.category in ("urgent", "important", "general") else "general"
    msg.reason = ext.reason
    msg.evidence_quote = ext.evidence_quote

    if not ext.has_action and msg.thread_id not in ACTIONS_BY_THREAD:
        return

    existing = ACTIONS_BY_THREAD.get(msg.thread_id)
    now_label = datetime.now(timezone.utc).strftime("%H:%M UTC")

    if existing is None:
        ACTIONS_BY_THREAD[msg.thread_id] = ActionCard(
            id=f"act_{msg.thread_id}",
            thread_id=msg.thread_id,
            title=ext.action_title or f"Follow up with {msg.sender}",
            deadline=ext.deadline or None,
            status="needs_review" if ext.needs_review else "pending",
            priority=msg.category,
            evidence_quote=ext.evidence_quote,
            source_message_ids=[msg.id],
            history=[f"[{now_label}] Created from {msg.sender}: {ext.action_title or msg.text[:60]}"],
        )
    else:
        # Update existing action card for the same thread instead of duplicating
        if msg.id not in existing.source_message_ids:
            existing.source_message_ids.append(msg.id)
        if ext.action_title:
            existing.title = ext.action_title
        if ext.deadline and ext.deadline != existing.deadline:
            old_dl = existing.deadline or "none"
            existing.deadline = ext.deadline
            existing.history.append(f"[{now_label}] Deadline updated from {old_dl} to {ext.deadline}")
        if ext.evidence_quote:
            existing.evidence_quote = ext.evidence_quote
        if ext.needs_review:
            existing.status = "needs_review"
            existing.history.append(f"[{now_label}] Flagged for review: {ext.review_reason or 'Check details'}")
        elif existing.status != "completed":
            existing.status = "pending"
        existing.priority = msg.category


def add_message(msg: UnifiedMessage) -> bool:
    if msg.id in SEEN_IDS:
        return False
    SEEN_IDS.add(msg.id)
    apply_extraction_to_state(msg)
    MESSAGES.append(msg)
    return True


def get_gmail_service():
    if not os.path.exists("credentials.json"):
        return None

    creds = None
    if os.path.exists("token.json"):
        creds = Credentials.from_authorized_user_file("token.json", GMAIL_SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(GoogleRequest())
        else:
            flow = InstalledAppFlow.from_client_secrets_file("credentials.json", GMAIL_SCOPES)
            creds = flow.run_local_server(port=0)
        with open("token.json", "w", encoding="utf-8") as token_file:
            token_file.write(creds.to_json())

    return build("gmail", "v1", credentials=creds)




@app.get("/dashboard-state")
def dashboard_state():
    actions = list(ACTIONS_BY_THREAD.values())
    return {
        "messages": MESSAGES,
        "actions": actions,
        "counts": {
            "total_messages": len(MESSAGES),
            "urgent": sum(1 for m in MESSAGES if m.category == "urgent"),
            "important": sum(1 for m in MESSAGES if m.category == "important"),
            "general": sum(1 for m in MESSAGES if m.category == "general"),
            "pending_actions": sum(1 for a in actions if a.status == "pending"),
            "needs_review": sum(1 for a in actions if a.status == "needs_review"),
            "completed": sum(1 for a in actions if a.status == "completed"),
        },
    }


@app.post("/actions/{action_id}/complete")
def complete_action(action_id: str):
    for action in ACTIONS_BY_THREAD.values():
        if action.id == action_id:
            action.status = "completed"
            action.history.append("Marked as completed")
            return action
    raise HTTPException(status_code=404, detail="Action not found")


@app.get("/messages")
def list_messages():
    return {"count": len(MESSAGES), "messages": MESSAGES}


@app.get("/webhook/whatsapp")
def verify_whatsapp_webhook(
    hub_mode: Optional[str] = Query(default=None, alias="hub.mode"),
    hub_verify_token: Optional[str] = Query(default=None, alias="hub.verify_token"),
    hub_challenge: Optional[str] = Query(default=None, alias="hub.challenge"),
):
    if hub_mode == "subscribe" and hub_verify_token == WHATSAPP_VERIFY_TOKEN and hub_challenge:
        return PlainTextResponse(content=hub_challenge, status_code=200)
    raise HTTPException(status_code=403, detail="Webhook verification failed")


@app.post("/webhook/whatsapp")
async def receive_whatsapp_webhook(request: Request):
    payload = await request.json()
    added_count = 0

    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            contacts = {c.get("wa_id"): c.get("profile", {}).get("name") for c in value.get("contacts", [])}

            for wa_msg in value.get("messages", []):
                if wa_msg.get("type") != "text":
                    continue
                wa_id = wa_msg.get("from", "unknown")
                sender_name = contacts.get(wa_id) or wa_id
                msg_id = wa_msg.get("id") or f"wa_{datetime.now(timezone.utc).timestamp()}"
                body = wa_msg.get("text", {}).get("body", "").strip()

                if not body:
                    continue

                created = add_message(
                    UnifiedMessage(
                        id=f"wa_{msg_id}",
                        source="whatsapp",
                        sender=sender_name,
                        thread_id=f"wa_{wa_id}",
                        text=body,
                        timestamp=datetime.now(timezone.utc).isoformat(),
                    )
                )
                if created:
                    added_count += 1

    return {"status": "received", "added": added_count}

from features import (
    ask_thread,
    build_team_board,
    consolidate_deadlines,
    detect_conflicts_and_risks,
    detect_thread_change,
    draft_responses,
    extract_event_timeline,
    generate_daily_briefing,
    plan_smart_reminder,
    redact_sensitive_text,
    summarize_thread,
    track_commitments,
)


class ThreadIdRequest(BaseModel):
    thread_id: str


class AskThreadRequest(BaseModel):
    thread_id: str
    question: str


class DraftReplyRequest(BaseModel):
    action_id: str
    user_choice: str = "concise and polite"


class ActionCorrectionRequest(BaseModel):
    title: Optional[str] = None
    deadline: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    correction_note: str = "Updated by user"


class RedactRequest(BaseModel):
    text: str

class WhatsAppActionIn(BaseModel):
    thread_id: str
    title: str
    owner: Optional[str] = None
    deadline: Optional[str] = None
    priority: str = "Important"
    quote: Optional[str] = None
    source_message_id: Optional[str] = None


@app.post("/api/whatsapp/to-action")
def whatsapp_item_to_action(req: WhatsAppActionIn):
    now_label = datetime.now(timezone.utc).strftime("%H:%M UTC")
    existing = ACTIONS_BY_THREAD.get(req.thread_id)

    if existing:
        if req.source_message_id and req.source_message_id not in existing.source_message_ids:
            existing.source_message_ids.append(req.source_message_id)

        if req.deadline and req.deadline != existing.deadline:
            old_deadline = existing.deadline
            existing.deadline = req.deadline
            existing.history.append(
                f"[{now_label}] Updated deadline from '{old_deadline}' to '{req.deadline}' via WhatsApp ({req.source_message_id or 'thread'})"
            )
        else:
            existing.history.append(
                f"[{now_label}] Appended WhatsApp signal from {req.owner or 'member'}: {req.title}"
            )
        return existing

    normalized_priority = (req.priority or "important").strip().lower()
    if normalized_priority not in {"urgent", "important", "general"}:
        normalized_priority = "important"

    source_ids = [req.source_message_id] if req.source_message_id else []

    new_action = ActionCard(
        id=f"act-{uuid4().hex[:8]}",
        thread_id=req.thread_id,
        title=req.title,
        deadline=req.deadline,
        status="pending",
        priority=normalized_priority,
        evidence_quote=req.quote or req.title,
        source_message_ids=source_ids,
        history=[
            f"[{now_label}] Created from WhatsApp ({req.source_message_id or req.thread_id}) — quote: \"{req.quote or req.title}\""
        ],
    )
    ACTIONS_BY_THREAD[req.thread_id] = new_action
    return new_action

def _thread_transcript(thread_id: str) -> str:
    thread_msgs = [m for m in MESSAGES if m.thread_id == thread_id]
    if not thread_msgs:
        raise HTTPException(status_code=404, detail="Thread not found")
    return "\n".join(f"[{m.id}] ({m.source}) {m.sender} at {m.timestamp}: {m.text}" for m in thread_msgs)


def _all_messages_blob() -> str:
    return "\n".join(f"[{m.id}] ({m.source}) {m.sender}: {m.text}" for m in MESSAGES[-30:])


def _all_actions_blob() -> str:
    return "\n".join(
        f"[{a.id}] {a.title} | deadline={a.deadline} | status={a.status} | priority={a.priority}"
        for a in ACTIONS_BY_THREAD.values()
    )


@app.post("/features/summarize")
def api_summarize(req: ThreadIdRequest):
    return summarize_thread(_thread_transcript(req.thread_id))


@app.post("/features/extract-event")
def api_extract_event(req: ThreadIdRequest):
    return extract_event_timeline(_thread_transcript(req.thread_id))


@app.get("/features/timeline")
def api_consolidate_deadlines():
    return consolidate_deadlines(_all_messages_blob())


@app.post("/features/check-thread-change")
def api_check_thread_change(req: ThreadIdRequest):
    action = ACTIONS_BY_THREAD.get(req.thread_id)
    if not action:
        raise HTTPException(status_code=404, detail="No action card for this thread")
    return detect_thread_change(action.model_dump_json(), _thread_transcript(req.thread_id))


@app.get("/features/conflicts")
def api_conflicts():
    return detect_conflicts_and_risks(_all_actions_blob(), _all_messages_blob())


@app.post("/features/ask-thread")
def api_ask_thread(req: AskThreadRequest):
    return ask_thread(req.question, _thread_transcript(req.thread_id))


@app.get("/features/daily-briefing")
def api_daily_briefing():
    return generate_daily_briefing(_all_actions_blob(), _all_messages_blob())


@app.post("/features/reminder-plan")
def api_reminder_plan(req: ThreadIdRequest):
    action = ACTIONS_BY_THREAD.get(req.thread_id)
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    return plan_smart_reminder(action.model_dump_json())


@app.post("/features/draft-reply")
def api_draft_reply(req: DraftReplyRequest):
    action = next((a for a in ACTIONS_BY_THREAD.values() if a.id == req.action_id), None)
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    transcript = _thread_transcript(action.thread_id)
    return draft_responses(action.title, action.deadline or "", req.user_choice, transcript)


@app.get("/features/commitments")
def api_commitments():
    return track_commitments(_all_messages_blob())


@app.get("/features/team-board")
def api_team_board():
    return build_team_board(_all_messages_blob())


@app.post("/features/redact")
def api_redact(req: RedactRequest):
    return redact_sensitive_text(req.text)


@app.patch("/actions/{action_id}")
def edit_action(action_id: str, req: ActionCorrectionRequest):
    for action in ACTIONS_BY_THREAD.values():
        if action.id == action_id:
            now_label = datetime.now(timezone.utc).strftime("%H:%M UTC")
            if req.title is not None:
                action.title = req.title
            if req.deadline is not None:
                action.deadline = req.deadline
            if req.priority is not None:
                action.priority = req.priority
            if req.status is not None:
                action.status = req.status
            action.history.append(f"[{now_label}] User correction: {req.correction_note}")
            return action
    raise HTTPException(status_code=404, detail="Action not found")

from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Optional
import re

router = APIRouter(prefix="/api/whatsapp", tags=["whatsapp"])

class ChatMessageIn(BaseModel):
    id: str
    sender: str
    timestamp: str
    text: str
    isMe: Optional[bool] = False

class ExtractRequest(BaseModel):
    chat_id: str
    chat_name: str
    messages: List[ChatMessageIn]

CASUAL_PATTERNS = re.compile(
    r"^(lol|haha|ok+|okay+|k+|cool|nice|same|ty|thanks|thx|brb|gm|gn|😂|😭|👍|🙏)+[.!]*$",
    re.IGNORECASE,
)

DEADLINE_KEYWORDS = re.compile(
    r"\b(by \d|before \d|due|deadline|today|tonight|tomorrow|eod|end of day|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}\s?(am|pm))\b",
    re.IGNORECASE,
)

COMMITMENT_KEYWORDS = re.compile(
    r"\b(i'?ll|i will|let me|i can|i am taking|handling|submitting|sending|uploading|reviewing|please share|please send|need to)\b",
    re.IGNORECASE,
)

DECISION_KEYWORDS = re.compile(
    r"\b(decided|finalized|confirmed|let'?s go with|agreed|changed to|moved to|we'?re doing)\b",
    re.IGNORECASE,
)


@router.post("/extract-key-items")

async def extract_key_items(payload: ExtractRequest):
    items = []
    for idx, msg in enumerate(payload.messages):
        text = msg.text.strip()
        if len(text) < 4 or CASUAL_PATTERNS.match(text):
            continue

        item_type = None
        if DEADLINE_KEYWORDS.search(text):
            item_type = "deadline"
        elif COMMITMENT_KEYWORDS.search(text):
            item_type = "commitment"
        elif DECISION_KEYWORDS.search(text):
            item_type = "decision"

        if not item_type:
            continue

        due_match = re.search(
            r"\b((?:by |before )?(?:today|tonight|tomorrow|eod|\d{1,2}(?::\d{2})?\s?(?:am|pm)|(?:mon|tues|wednes|thurs|fri|satur|sun)day))\b",
            text,
            re.IGNORECASE,
        )

        items.append({
            "id": f"ext-{msg.id}-{idx}",
            "type": item_type,
            "title": text[:90] + ("..." if len(text) > 90 else ""),
            "owner": msg.sender,
            "due": due_match.group(1).strip() if due_match else None,
            "sourceMessageId": msg.id,
            "quote": text,
        })

    return {"chat_id": payload.chat_id, "items": items}
app.include_router(router)