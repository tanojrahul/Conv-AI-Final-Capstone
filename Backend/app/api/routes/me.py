from fastapi import APIRouter, BackgroundTasks, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.planner import weekly_plan
from app.api.schemas import ConsentsIn, ProfileUpdate, UserOut
from app.core.security import get_current_user
from app.db.models import ActivityAttempt, Badge, Consent, PointsLedger, User, UserBadge, UserMilestone, UserWordState
from app.db.session import SessionLocal, get_db
from app.services import content as C
from app.services import gamification as G
from app.services import learner as L
from app.services import srs
from app.services.analytics import analytics
from app.services.placement import init_milestones

router = APIRouter(prefix="/me", tags=["me"])


@router.get("", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.patch("", response_model=UserOut)
def update_me(body: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(user, k, v)
    db.commit()
    return user


@router.post("/skip-placement", response_model=UserOut)
def skip_placement(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.cefr_level = user.self_assessed_level or "A1"
    user.onboarded = True
    init_milestones(db, user)
    db.commit()
    return user


@router.get("/consents")
def get_consents(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(Consent).where(Consent.user_id == user.id))
    return {r.kind: {"granted": r.granted, "updated_at": r.updated_at.isoformat()} for r in rows}


@router.put("/consents")
def set_consents(body: ConsentsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    for kind, granted in body.consents.items():
        row = db.scalar(select(Consent).where(Consent.user_id == user.id, Consent.kind == kind))
        if row:
            row.granted = granted
        else:
            db.add(Consent(user_id=user.id, kind=kind, granted=granted))
    L.log_event(db, user.id, "consent_updated", {k: v for k, v in body.consents.items()})
    db.commit()
    return get_consents(user, db)


@router.get("/stats")
def stats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    xp = G.total_xp(db, user.id)
    current, longest = G.streaks(db, user.id)
    return {
        "xp": xp, **G.level_from_xp(xp), "streak": current, "longest_streak": longest,
        "today_xp": G.today_xp(db, user.id), "daily_goal_xp": user.daily_goal_xp,
        "words_learned": G.words_learned(db, user.id), "due_reviews": srs.due_count(db, user.id),
    }


@router.get("/dashboard")
def dashboard(bg: BackgroundTasks, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    nxt = C.recommend_next(db, user)
    m = C.current_milestone(db, user)
    um = db.get(UserMilestone, (user.id, m.id)) if m else None
    recent = db.scalars(select(UserBadge).where(UserBadge.user_id == user.id).order_by(UserBadge.awarded_at.desc()).limit(4))
    badges = [db.get(Badge, b.badge_id) for b in recent]
    if nxt:
        bg.add_task(_prefetch_job, user.id, 2)
    return {
        "stats": stats(user, db),
        "next": nxt,
        "current_milestone": None if not m else {
            "id": m.id, "title": m.title, "title_native": m.title_native, "cefr_level": m.cefr_level, "unit": m.unit, "icon": m.icon,
            "activity_types": m.activity_types, "completed_types": um.completed_types if um else [],
        },
        "skills": L.mastery_map(db, user.id),
        "recent_badges": [{"id": b.id, "name": b.name, "name_te": b.name_te, "icon": b.icon, "tier": b.tier} for b in badges if b],
    }


@router.get("/analytics")
def get_analytics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return analytics(db, user)


@router.get("/next")
def next_activity(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return C.recommend_next(db, user)


@router.get("/plan")
def plan(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    current, _ = G.streaks(db, user.id)
    profile = {
        "level": user.cefr_level, "goals": user.goals, "interests": user.interests, "daily_goal_xp": user.daily_goal_xp,
        "skills": L.mastery_map(db, user.id), "weak_skills": L.weak_skills(db, user.id) or ["vocabulary", "grammar"],
        "due_reviews": srs.due_count(db, user.id), "streak": current,
    }
    return weekly_plan(profile, user.native_lang, user.target_lang).model_dump()


def _prefetch_job(user_id: str, max_items: int) -> None:
    with SessionLocal() as db:
        if user := db.get(User, user_id):
            C.prefetch(db, user, max_items)


@router.post("/prefetch", status_code=202)
def prefetch(bg: BackgroundTasks, user: User = Depends(get_current_user)):
    """Called by the PWA when the device is idle/charging to pre-generate upcoming content."""
    bg.add_task(_prefetch_job, user.id, 4)
    return {"queued": True}


@router.get("/export")
def export_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    def rows(model, *where):
        return [{c.name: getattr(r, c.name) for c in model.__table__.columns} for r in db.scalars(select(model).where(*where))]

    profile = UserOut.model_validate(user).model_dump()
    return {
        "profile": profile,
        "consents": rows(Consent, Consent.user_id == user.id),
        "attempts": rows(ActivityAttempt, ActivityAttempt.user_id == user.id),
        "words": rows(UserWordState, UserWordState.user_id == user.id),
        "points": rows(PointsLedger, PointsLedger.user_id == user.id),
    }


@router.delete("", status_code=204)
def delete_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(user)
    db.commit()
