import base64
import json
import os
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

def fallback_extract(msg: UnifiedMessage) -> ExtractionResult:
    cleaned = clean_email_text(msg.text)
    lower = cleaned.lower()
    first_sentence = re.split(r"(?<=[.!?])\s+", cleaned)[0][:160]

    promo_or_event_words = [
        "sale", "discount", "% off", "unsubscribe", "offer ends", "limited time deal",
        "dear students", "greetings from", "we are excited to announce",
        "register now", "registrations open", "problem-solving challenge", "hackathon",
    ]
    if any(w in lower for w in promo_or_event_words):
        return ExtractionResult(
            category="general",
            reason="Mass announcement or club/event promotion without a direct personal commitment.",
            evidence_quote=first_sentence,
            has_action=False,
        )

    conflict_words = ["maybe", "not sure", "check if", "tentative", "or maybe", "conflict"]
    has_conflict = any(w in lower for w in conflict_words)

    urgent_words = ["today", "asap", "urgent", "deadline", "by 5", "by 6", "by 7", "interview", "due"]
    important_words = ["meeting", "review", "submit", "confirm", "report", "tomorrow", "monday", "tuesday", "wednesday", "thursday", "friday"]

    deadline_match = re.search(
        r"\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b",
        lower,
    )
    deadline_str = deadline_match.group(0).upper() if deadline_match else ""

    has_action = any(w in lower for w in ["confirm", "submit", "review", "send", "prepare", "reply", "complete"])

    if any(w in lower for w in urgent_words):
        category = "urgent"
        reason = "Contains time-sensitive or direct deadline cues."
    elif any(w in lower for w in important_words) or has_action:
        category = "important"
        reason = "Contains actionable task, meeting, or direct follow-up."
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
        needs_review=has_conflict or (has_action and not deadline_str),
        review_reason="Ambiguous or conflicting timing detected." if has_conflict else ("Action detected without a clear deadline." if has_action and not deadline_str else ""),
    )

def ai_extract(msg: UnifiedMessage) -> ExtractionResult:
    if not GEMINI_API_KEY or genai is None or types is None:
        return fallback_extract(msg)

    try:
        client = genai.Client(api_key=GEMINI_API_KEY)
        prompt = (
            "You are MsgMind, a smart message prioritizer. Analyze this message and return JSON.\n"
            "Rules:\n"
            "- category must be 'urgent', 'important', or 'general'.\n"
            "- Do NOT mark promotional urgency (sales/discounts) as urgent; keep promos as 'general' with has_action=false.\n"
            "- evidence_quote must be a short exact quote from the message.\n"
            "- Set needs_review=true if the deadline is conflicting, vague, or uncertain.\n\n"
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