from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.schemas import CheckIn, SubmitIn
from app.content.schemas import KIND_SCHEMA
from app.core.security import get_current_user
from app.db.models import ActivityAttempt, GeneratedContent, Milestone, User, UserMilestone
from app.db.session import get_db
from app.knowledge.loader import load_rulebook
from app.services import content as C

router = APIRouter(tags=["learning"])

Kind = Literal["lesson", "flashcards", "quiz", "reading", "writing", "cheatsheet", "listening"]


def _milestone_out(m: Milestone, um: UserMilestone | None) -> dict:
    done = um.completed_types if um else []
    return {
        "id": m.id, "order": m.order, "unit": m.unit, "cefr_level": m.cefr_level, "title": m.title, "title_native": m.title_native,
        "description": m.description, "icon": m.icon, "activity_types": m.activity_types, "skills": m.skills,
        "status": um.status if um else "locked", "completed_types": done, "best_scores": um.best_scores if um else {},
        "progress": round(len(set(done) & set(m.activity_types)) / max(1, len(m.activity_types)), 3),
    }


def _content_out(c: GeneratedContent) -> dict:
    return {
        "id": c.id, "kind": c.kind, "milestone_id": c.milestone_id, "payload": C.public_payload(c), "judge_score": c.judge_score,
        "model": c.model, "difficulty": c.difficulty, "created_at": c.created_at.isoformat(),
    }


@router.get("/curriculum")
def curriculum(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ms = db.scalars(select(Milestone).where(Milestone.lang_pair == user.lang_pair).order_by(Milestone.order))
    ums = {u.milestone_id: u for u in db.scalars(select(UserMilestone).where(UserMilestone.user_id == user.id))}
    items = [_milestone_out(m, ums.get(m.id)) for m in ms]
    current = C.current_milestone(db, user)
    return {"lang_pair": user.lang_pair, "current_id": current.id if current else None, "milestones": items}


@router.get("/milestones/{milestone_id}")
def milestone_detail(milestone_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    m = db.get(Milestone, milestone_id)
    if not m or m.lang_pair != user.lang_pair:
        raise HTTPException(404, "Milestone not found")
    out = _milestone_out(m, db.get(UserMilestone, (user.id, m.id)))
    out["rules"] = [r.public() for r in load_rulebook(user.target_lang).many(m.grammar_rule_ids)]
    return out


@router.get("/milestones/{milestone_id}/activities/{kind}")
def get_activity(milestone_id: str, kind: Kind, fresh: bool = False, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    m = db.get(Milestone, milestone_id)
    if not m or m.lang_pair != user.lang_pair:
        raise HTTPException(404, "Milestone not found")
    try:
        return _content_out(C.get_or_create_content(db, user, m, kind, fresh=fresh))
    except C.ContentError as e:
        raise HTTPException(409, str(e)) from e


@router.get("/content/{content_id}")
def get_content(content_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.get(GeneratedContent, content_id)
    if not c or c.user_id != user.id:
        raise HTTPException(404, "Content not found")
    return _content_out(c)


@router.post("/content/{content_id}/check")
def check(content_id: str, body: CheckIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.get(GeneratedContent, content_id)
    if not c or c.user_id != user.id:
        raise HTTPException(404, "Content not found")
    try:
        return C.check_answer(db, c, body.question_id, body.answer)
    except C.ContentError as e:
        raise HTTPException(422, str(e)) from e


@router.post("/content/{content_id}/submit")
def submit(content_id: str, body: SubmitIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = db.get(GeneratedContent, content_id)
    if not c or c.user_id != user.id:
        raise HTTPException(404, "Content not found")
    try:
        return C.submit(db, user, c, body.answers, body.duration_ms)
    except C.ContentError as e:
        raise HTTPException(422, str(e)) from e


@router.get("/history")
def history(limit: int = Query(30, ge=1, le=100), offset: int = Query(0, ge=0), kind: Kind | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = select(ActivityAttempt, GeneratedContent, Milestone).join(GeneratedContent, GeneratedContent.id == ActivityAttempt.content_id).outerjoin(Milestone, Milestone.id == ActivityAttempt.milestone_id).where(ActivityAttempt.user_id == user.id)
    if kind:
        q = q.where(ActivityAttempt.activity_type == kind)
    rows = db.execute(q.order_by(ActivityAttempt.created_at.desc()).offset(offset).limit(limit)).all()
    return [
        {
            "attempt_id": a.id, "content_id": c.id, "kind": a.activity_type, "title": c.payload.get("title", a.activity_type), "score": a.score, "xp": a.xp,
            "duration_ms": a.duration_ms, "created_at": a.created_at.isoformat(), "milestone": {"id": m.id, "title": m.title} if m else None,
        }
        for a, c, m in rows
    ]


@router.get("/attempts/{attempt_id}")
def attempt_detail(attempt_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = db.get(ActivityAttempt, attempt_id)
    if not a or a.user_id != user.id:
        raise HTTPException(404, "Attempt not found")
    c = db.get(GeneratedContent, a.content_id) if a.content_id else None
    # After submitting, the learner may see the full answer key for review.
    return {"attempt_id": a.id, "kind": a.activity_type, "score": a.score, "answers": a.answers, "feedback": a.feedback, "content": c.payload if c else None, "created_at": a.created_at.isoformat()}


@router.get("/rules/{rule_id}")
def rule(rule_id: str, user: User = Depends(get_current_user)):
    r = load_rulebook(user.target_lang).get(rule_id)
    if not r:
        raise HTTPException(404, "Rule not found")
    return r.public()


@router.get("/kinds")
def kinds():
    return sorted(KIND_SCHEMA)
