import json

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.schemas import MessageIn
from app.core.security import get_current_user, user_from_token
from app.db.models import ChatChannel, ChatMessage, User, utcnow
from app.db.session import SessionLocal, get_db
from app.services import community as CM

router = APIRouter(prefix="/community", tags=["community"])


@router.get("/channels")
def channels(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(ChatChannel).where((ChatChannel.lang_pair.is_(None)) | (ChatChannel.lang_pair == user.lang_pair)))
    return [{"id": c.id, "name": c.name, "description": c.description, "emoji": c.emoji, "lang_pair": c.lang_pair, "online": len(CM.manager.channels.get(c.id, ()))} for c in rows]


def _channel(db: Session, channel_id: str, user: User) -> ChatChannel:
    ch = db.get(ChatChannel, channel_id)
    if not ch or (ch.lang_pair and ch.lang_pair != user.lang_pair):
        raise HTTPException(404, "Channel not found")
    return ch


@router.get("/channels/{channel_id}/messages")
def messages(channel_id: str, before: str | None = None, limit: int = Query(50, ge=1, le=100), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _channel(db, channel_id, user)
    q = select(ChatMessage).where(ChatMessage.channel_id == channel_id)
    if before and (ref := db.get(ChatMessage, before)):
        q = q.where(ChatMessage.created_at < ref.created_at)
    rows = list(db.scalars(q.order_by(ChatMessage.created_at.desc()).limit(limit)).unique())
    return [CM.serialize(m) for m in reversed(rows)]


@router.post("/channels/{channel_id}/messages", status_code=201)
async def post(channel_id: str, body: MessageIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _channel(db, channel_id, user)
    msg, err = await CM.post_message(db, user, channel_id, body.content)
    if err:
        raise HTTPException(422, err)
    return msg


@router.websocket("/ws/{channel_id}")
async def ws(websocket: WebSocket, channel_id: str, token: str = Query(...)):
    with SessionLocal() as db:
        user = user_from_token(db, token)
        ch = db.get(ChatChannel, channel_id)
        if not user or not ch or (ch.lang_pair and ch.lang_pair != user.lang_pair):
            await websocket.close(code=4401)
            return
        user_id = user.id
    await CM.manager.connect(channel_id, websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                content = str(json.loads(raw).get("content", ""))
            except (json.JSONDecodeError, AttributeError):
                continue
            with SessionLocal() as db:
                user = db.get(User, user_id)
                if not user:
                    break
                _, err = await CM.post_message(db, user, channel_id, content)
            if err:
                await websocket.send_json({"type": "error", "error": err, "at": utcnow().isoformat()})
    except WebSocketDisconnect:
        pass
    finally:
        CM.manager.disconnect(channel_id, websocket)
