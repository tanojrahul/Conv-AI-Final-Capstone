from datetime import timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import ActivityAttempt, Milestone, StreakDay, User, UserMilestone, UserWordState
from app.db.utils import day_start_utc, today
from app.services import gamification as G
from app.services import learner as L


def analytics(db: Session, user: User) -> dict[str, Any]:
    start = today() - timedelta(days=364)
    heat = {d.day.isoformat(): {"xp": d.xp, "activities": d.activities} for d in db.scalars(select(StreakDay).where(StreakDay.user_id == user.id, StreakDay.day >= start))}

    since = day_start_utc(today() - timedelta(days=29))
    attempts = list(db.scalars(select(ActivityAttempt).where(ActivityAttempt.user_id == user.id, ActivityAttempt.created_at >= since).order_by(ActivityAttempt.created_at)))
    daily: dict[str, list[float]] = {}
    for a in attempts:
        if a.activity_type in {"lesson", "cheatsheet"}:
            continue
        daily.setdefault(a.created_at.date().isoformat(), []).append(a.score)
    accuracy = [{"date": d, "accuracy": round(sum(v) / len(v), 3), "count": len(v)} for d, v in sorted(daily.items())]

    by_type = db.execute(
        select(ActivityAttempt.activity_type, func.count(), func.avg(ActivityAttempt.score), func.sum(ActivityAttempt.duration_ms))
        .where(ActivityAttempt.user_id == user.id)
        .group_by(ActivityAttempt.activity_type)
    ).all()
    words = dict(db.execute(select(UserWordState.state, func.count()).where(UserWordState.user_id == user.id).group_by(UserWordState.state)).all())
    total_ms = sum(int(r[3] or 0) for r in by_type)
    ms_total = int(db.scalar(select(func.count()).select_from(Milestone).where(Milestone.lang_pair == user.lang_pair)) or 0)
    ms_done = int(db.scalar(select(func.count()).select_from(UserMilestone).where(UserMilestone.user_id == user.id, UserMilestone.status == "completed")) or 0)
    current, longest = G.streaks(db, user.id)
    xp = G.total_xp(db, user.id)
    return {
        "heatmap": heat,
        "accuracy": accuracy,
        "skills": L.mastery_map(db, user.id),
        "activity_types": [{"type": t, "count": c, "avg_score": round(float(a or 0), 3), "minutes": round((m or 0) / 60000, 1)} for t, c, a, m in by_type],
        "words": {"new": words.get("new", 0), "learning": words.get("learning", 0), "review": words.get("review", 0), "mastered": words.get("mastered", 0)},
        "totals": {
            "xp": xp, **G.level_from_xp(xp), "minutes": round(total_ms / 60000, 1), "activities": sum(int(r[1]) for r in by_type),
            "milestones_completed": ms_done, "milestones_total": ms_total, "streak": current, "longest_streak": longest,
            "words_learned": G.words_learned(db, user.id),
        },
    }
