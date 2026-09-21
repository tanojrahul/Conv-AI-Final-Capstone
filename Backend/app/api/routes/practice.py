from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.schemas import GameSubmitIn, ReviewIn
from app.core.security import get_current_user
from app.db.models import Badge, DailyGameScore, User, UserBadge, UserWordState, Word
from app.db.session import get_db
from app.services import gamification as G
from app.services import learner as L
from app.services import srs

router = APIRouter(tags=["practice"])


def _word_out(s: UserWordState) -> dict:
    w = s.word
    return {
        "word_id": w.id, "term": w.lemma, "translation": w.translation, "transliteration": w.transliteration, "pos": w.pos, "example": w.example,
        "state": s.state, "due_at": s.due_at.isoformat(), "reps": s.reps, "lapses": s.lapses, "interval_days": s.interval_days,
        "accuracy": round(s.correct_count / s.seen_count, 3) if s.seen_count else None,
    }


@router.get("/review/due")
def due(limit: int = Query(20, ge=1, le=100), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"total_due": srs.due_count(db, user.id), "cards": [_word_out(s) for s in srs.due_states(db, user.id, limit)]}


@router.post("/review")
def review(body: ReviewIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    st = db.get(UserWordState, (user.id, body.word_id))
    if not st:
        raise HTTPException(404, "Word not tracked")
    srs.schedule(st, srs.GRADES[body.grade])
    L.update_mastery(db, user.id, "vocabulary", 1.0 if body.grade in {"good", "easy"} else 0.0)
    G.award_xp(db, user.id, 1 if body.grade == "again" else 2, "review", count_activity=False)
    L.log_event(db, user.id, "review", {"word_id": body.word_id, "grade": body.grade})
    badges = G.check_badges(db, user)
    db.commit()
    return {"word": _word_out(st), "new_badges": badges}


@router.get("/words")
def words(state: Literal["new", "learning", "review", "mastered"] | None = None, q: str | None = Query(None, max_length=60), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(UserWordState).join(Word).where(UserWordState.user_id == user.id)
    if state:
        stmt = stmt.where(UserWordState.state == state)
    if q:
        stmt = stmt.where(Word.lemma.ilike(f"%{q}%") | Word.translation.ilike(f"%{q}%"))
    return [_word_out(s) for s in db.scalars(stmt.order_by(Word.lemma).limit(500)).unique()]


@router.get("/badges")
def badges(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    owned = {b.badge_id: b.awarded_at for b in db.scalars(select(UserBadge).where(UserBadge.user_id == user.id))}
    return [
        {"id": b.id, "name": b.name, "name_te": b.name_te, "description": b.description, "icon": b.icon, "tier": b.tier, "earned": b.id in owned, "awarded_at": owned[b.id].isoformat() if b.id in owned else None}
        for b in db.scalars(select(Badge))
    ]


@router.get("/leaderboard")
def leaderboard(scope: Literal["global", "pair"] = "global", period: Literal["week", "all"] = "week", user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return G.leaderboard(db, user, scope, period)


@router.get("/game/daily")
def daily_game(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    game = G.daily_game(db, user.lang_pair)
    played = db.get(DailyGameScore, (user.id, game.id))
    items = [{k: v for k, v in it.items() if k != "answer"} for it in game.payload["items"]]
    return {
        "id": game.id, "day": game.day.isoformat(), "title": game.payload["title"], "time_limit_s": game.payload["time_limit_s"], "items": items,
        "played": played is not None, "my_score": played.score if played else None, "leaderboard": G.game_leaderboard(db, game, user),
    }


@router.post("/game/daily/submit")
def submit_game(body: GameSubmitIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    game = G.daily_game(db, user.lang_pair)
    if db.get(DailyGameScore, (user.id, game.id)):
        raise HTTPException(409, "You've already played today's game. Come back tomorrow!")
    score, correct, results = G.score_game(game, body.answers, body.time_ms)
    db.add(DailyGameScore(user_id=user.id, game_id=game.id, score=score, correct=correct, time_ms=body.time_ms))
    G.award_xp(db, user.id, correct * 2, "daily_game")
    L.log_event(db, user.id, "daily_game", {"score": score, "correct": correct, "time_ms": body.time_ms})
    badges = G.check_badges(db, user)
    db.commit()
    return {"score": score, "correct": correct, "total": len(results), "results": results, "xp": correct * 2, "new_badges": badges, "leaderboard": G.game_leaderboard(db, game, user)}
