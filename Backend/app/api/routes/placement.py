from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.schemas import PlacementAnswerIn, PlacementStartIn
from app.core.security import get_current_user
from app.db.models import PlacementSession, User
from app.db.session import get_db
from app.services import placement as P

router = APIRouter(prefix="/placement", tags=["placement"])


@router.post("/start")
def start(body: PlacementStartIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if body.self_assessed_level:
        user.self_assessed_level = body.self_assessed_level
    session, item = P.start(db, user)
    return {"session_id": session.id, "item": item}


@router.post("/answer")
def answer(body: PlacementAnswerIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    session = db.get(PlacementSession, body.session_id)
    if not session or session.user_id != user.id:
        raise HTTPException(404, "Placement session not found")
    try:
        return P.answer(db, user, session, body.item_id, body.choice)
    except ValueError as e:
        raise HTTPException(409, str(e)) from e
