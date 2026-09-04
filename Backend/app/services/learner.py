"""Adaptive learner model: per-skill mastery, difficulty control and a UCB1 bandit over activity types.

Bandit rewards target 'desirable difficulty' (~75% success) rather than raw score, so it favours activities
that stretch the learner without frustrating them. All decisions are logged for later offline RL training."""

import math
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import BanditArm, BehaviorEvent, SkillMastery

SKILLS = ["reading", "writing", "listening", "speaking", "vocabulary", "grammar"]
SWEET_SPOT = 0.75


def log_event(db: Session, user_id: str, type_: str, payload: dict[str, Any] | None = None) -> None:
    db.add(BehaviorEvent(user_id=user_id, type=type_, payload=payload or {}))


def _mastery_row(db: Session, user_id: str, skill: str) -> SkillMastery:
    row = db.get(SkillMastery, (user_id, skill))
    if not row:
        row = SkillMastery(user_id=user_id, skill=skill, mastery=0.3, difficulty=2, samples=0)
        db.add(row)
    return row


def update_mastery(db: Session, user_id: str, skill: str, score: float) -> SkillMastery:
    row = _mastery_row(db, user_id, skill)
    alpha = 0.35 if row.samples < 5 else 0.15
    row.mastery = round((1 - alpha) * row.mastery + alpha * score, 4)
    row.samples += 1
    if score >= 0.9 and row.mastery >= 0.65:
        row.difficulty = min(5, row.difficulty + 1)
    elif score < 0.5:
        row.difficulty = max(1, row.difficulty - 1)
    return row


def difficulty_for(db: Session, user_id: str, skill: str) -> int:
    row = db.get(SkillMastery, (user_id, skill))
    return row.difficulty if row else 2


def mastery_map(db: Session, user_id: str) -> dict[str, float]:
    rows = {r.skill: r for r in db.scalars(select(SkillMastery).where(SkillMastery.user_id == user_id))}
    return {s: round(rows[s].mastery, 3) if s in rows else 0.0 for s in SKILLS}


def weak_skills(db: Session, user_id: str, n: int = 2) -> list[str]:
    rows = list(db.scalars(select(SkillMastery).where(SkillMastery.user_id == user_id, SkillMastery.samples > 0)))
    rows.sort(key=lambda r: r.mastery)
    return [r.skill for r in rows[:n]]


def reward(score: float) -> float:
    return max(0.0, 1.0 - abs(score - SWEET_SPOT) * 2)


def update_bandit(db: Session, user_id: str, arm: str, score: float) -> None:
    row = db.get(BanditArm, (user_id, arm))
    if not row:
        row = BanditArm(user_id=user_id, arm=arm, pulls=0, reward_sum=0.0)
        db.add(row)
    row.pulls += 1
    row.reward_sum += reward(score)


def choose_activity(db: Session, user_id: str, arms: list[str]) -> str:
    stats = {r.arm: r for r in db.scalars(select(BanditArm).where(BanditArm.user_id == user_id, BanditArm.arm.in_(arms)))}
    for a in arms:
        if a not in stats or stats[a].pulls == 0:
            return a
    total = sum(s.pulls for s in stats.values())
    return max(arms, key=lambda a: stats[a].reward_sum / stats[a].pulls + math.sqrt(2 * math.log(total) / stats[a].pulls))
