import asyncio
import logging
import re
import time
from collections import defaultdict, deque
from typing import Any

from fastapi import WebSocket
from sqlalchemy.orm import Session

from app.content import prompts as P
from app.content.schemas import ModerationResult, TutorReply
from app.db.models import ChatMessage, User
from app.knowledge.retriever import get_retriever
from app.llm import LLMError, get_llm

log = logging.getLogger(__name__)

TUTOR_MENTION = re.compile(r"@tutor\b", re.I)
_PHONE = re.compile(r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)")
_RATE_WINDOW_S, _RATE_MAX = 10, 5
_recent: dict[str, deque[float]] = defaultdict(deque)


def rate_limited(user_id: str) -> bool:
    now = time.monotonic()
    q = _recent[user_id]
    while q and now - q[0] > _RATE_WINDOW_S:
        q.popleft()
    if len(q) >= _RATE_MAX:
        return True
    q.append(now)
    return False


def moderate(text: str) -> ModerationResult:
    if _PHONE.search(text):
        return ModerationResult(allowed=False, reason="Please don't share phone numbers in public channels.")
    try:
        return get_llm().structured(P.MODERATION_TEMPLATE.format(text=text[:2000]), ModerationResult, task="fast", temperature=0.0, hints={"text": text})
    except LLMError as e:
        log.warning("moderation unavailable: %s", e)
        from app.core.config import get_settings
        from app.llm.mock import MockProvider

        return MockProvider(get_settings()).structured("", ModerationResult, hints={"text": text})


def tutor_answer(user: User, question: str) -> str:
    rules = get_retriever().search(question, user.target_lang, k=3)
    prompt = P.TUTOR_TEMPLATE.format(
        rules="\n".join(r.as_prompt() for r in rules) or "-", native=P.LANG_NAME[user.native_lang],
        target=P.LANG_NAME[user.target_lang], level=user.cefr_level or "A1", question=question,
    )
    hints = {"question": question, "native": user.native_lang, "target": user.target_lang}
    try:
        reply = get_llm().structured(prompt, TutorReply, task="tutor", system=P.TUTOR_SYSTEM.format(native=P.LANG_NAME[user.native_lang]), temperature=0.4, hints=hints)
    except LLMError:
        return "Sorry, the tutor is unavailable right now. Please try again soon."
    examples = "\n".join(f"• {e.target} — {e.native}" for e in reply.examples)
    return f"{reply.answer}\n{examples}".strip()


def serialize(msg: ChatMessage) -> dict[str, Any]:
    return {
        "id": msg.id,
        "channel_id": msg.channel_id,
        "content": msg.content,
        "is_ai": msg.is_ai,
        "reply_to": msg.reply_to,
        "created_at": msg.created_at.isoformat(),
        "user": None if msg.is_ai or not msg.user else {"id": msg.user.id, "name": msg.user.display_name, "avatar_seed": msg.user.avatar_seed, "pair": msg.user.lang_pair},
    }


class ConnectionManager:
    """In-process fan-out. For multiple API workers, back this with Supabase Realtime or Redis pub/sub."""

    def __init__(self):
        self.channels: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, channel: str, ws: WebSocket) -> None:
        await ws.accept()
        self.channels[channel].add(ws)

    def disconnect(self, channel: str, ws: WebSocket) -> None:
        self.channels[channel].discard(ws)

    async def broadcast(self, channel: str, data: dict[str, Any]) -> None:
        dead = []
        for ws in list(self.channels[channel]):
            try:
                await ws.send_json(data)
            except Exception:  # noqa: BLE001
                dead.append(ws)
        for ws in dead:
            self.disconnect(channel, ws)


manager = ConnectionManager()


async def post_message(db: Session, user: User, channel_id: str, content: str) -> tuple[dict[str, Any] | None, str | None]:
    """Returns (message, error). Also triggers an AI tutor reply when @tutor is mentioned."""
    content = content.strip()
    if not content or len(content) > 2000:
        return None, "Message must be 1-2000 characters."
    if rate_limited(user.id):
        return None, "You're sending messages too quickly. Please wait a moment."
    verdict = await asyncio.to_thread(moderate, content)
    if not verdict.allowed:
        return None, verdict.reason or "This message isn't allowed in the community."
    msg = ChatMessage(channel_id=channel_id, user_id=user.id, content=content)
    db.add(msg)
    db.commit()
    db.refresh(msg)
    data = serialize(msg)
    await manager.broadcast(channel_id, {"type": "message", "message": data})
    if TUTOR_MENTION.search(content):
        asyncio.create_task(_tutor_reply(user.id, channel_id, msg.id, TUTOR_MENTION.sub("", content).strip()))
    return data, None


async def _tutor_reply(user_id: str, channel_id: str, reply_to: str, question: str) -> None:
    from app.db.session import SessionLocal

    with SessionLocal() as db:
        user = db.get(User, user_id)
        if not user:
            return
        answer = await asyncio.to_thread(tutor_answer, user, question)
        ai = ChatMessage(channel_id=channel_id, user_id=None, content=answer, is_ai=True, reply_to=reply_to)
        db.add(ai)
        db.commit()
        db.refresh(ai)
        await manager.broadcast(channel_id, {"type": "message", "message": serialize(ai)})
