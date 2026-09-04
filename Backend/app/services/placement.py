"""Adaptive placement test: staircase over CEFR blocks of 3 items from a vetted bank."""

import random
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import Milestone, PlacementSession, User, UserMilestone, utcnow
from app.knowledge.loader import CEFR_ORDER, level_index, load_placement_bank

BLOCK = 3
PASS = 2


def _bank(target: str) -> list[dict[str, Any]]:
    return load_placement_bank()[target]


def _levels(target: str) -> list[str]:
    present = {i["level"] for i in _bank(target)}
    return [lv for lv in CEFR_ORDER if lv in present]


def _pick(session: PlacementSession, target: str) -> dict[str, Any] | None:
    st = session.state
    level = _levels(target)[st["idx"]]
    pool = [i for i in _bank(target) if i["level"] == level and i["id"] not in st["asked"]]
    if not pool:
        return None
    return random.Random(f"{session.id}:{len(st['asked'])}").choice(pool)


def public_item(item: dict[str, Any], session: PlacementSession, target: str) -> dict[str, Any]:
    st = session.state
    return {
        "id": item["id"],
        "level": item["level"],
        "skill": item["skill"],
        "prompt": item["prompt"],
        "options": item["options"],
        "index": len(st["answers"]) + 1,
        "max_items": BLOCK * len(_levels(target)),
    }


def start(db: Session, user: User) -> tuple[PlacementSession, dict[str, Any]]:
    levels = _levels(user.target_lang)
    start_idx = min(level_index(user.self_assessed_level), len(levels) - 1)
    session = PlacementSession(user_id=user.id, state={"idx": start_idx, "asked": [], "answers": [], "passed": [], "failed": [], "current": None})
    db.add(session)
    db.flush()
    item = _pick(session, user.target_lang)
    session.state = {**session.state, "current": item["id"], "asked": [item["id"]]}
    db.commit()
    return session, public_item(item, session, user.target_lang)


def answer(db: Session, user: User, session: PlacementSession, item_id: str, choice: str) -> dict[str, Any]:
    st = dict(session.state)
    if session.status != "active" or st.get("current") != item_id:
        raise ValueError("This question is not the current one")
    target = user.target_lang
    levels = _levels(target)
    item = next(i for i in _bank(target) if i["id"] == item_id)
    st["answers"] = [*st["answers"], {"id": item_id, "level": item["level"], "correct": choice == item["answer"]}]
    block = [a for a in st["answers"] if a["level"] == levels[st["idx"]]]

    done = False
    if len(block) >= BLOCK:
        idx = st["idx"]
        if sum(a["correct"] for a in block) >= PASS:
            st["passed"] = [*st["passed"], idx]
            if idx + 1 >= len(levels) or (idx + 1) in st["failed"]:
                done = True
            else:
                st["idx"] = idx + 1
        else:
            st["failed"] = [*st["failed"], idx]
            if idx > 0 and (idx - 1) not in st["passed"] and (idx - 1) not in st["failed"]:
                st["idx"] = idx - 1
            else:
                done = True

    nxt = None if done else _pick(session, target)
    if nxt is None:
        done = True
    if done:
        result = levels[max(st["passed"])] if st["passed"] else "A1"
        session.status = "completed"
        session.result_level = result
        session.completed_at = utcnow()
        st["current"] = None
        session.state = st
        apply_result(db, user, result)
        db.commit()
        correct = sum(a["correct"] for a in st["answers"])
        return {"done": True, "level": result, "correct": correct, "total": len(st["answers"]), "beginner": not st["passed"]}

    st["current"] = nxt["id"]
    st["asked"] = [*st["asked"], nxt["id"]]
    session.state = st
    db.commit()
    return {"done": False, "next": public_item(nxt, session, target)}


def apply_result(db: Session, user: User, level: str) -> None:
    user.cefr_level = level
    user.onboarded = True
    init_milestones(db, user)


def init_milestones(db: Session, user: User) -> None:
    """Milestones below the learner's level stay open for review; the first at their level becomes current."""
    ms = list(db.scalars(select(Milestone).where(Milestone.lang_pair == user.lang_pair).order_by(Milestone.order)))
    lvl = level_index(user.cefr_level)
    first_open = next((m for m in ms if level_index(m.cefr_level) >= lvl), ms[-1] if ms else None)
    for m in ms:
        um = db.get(UserMilestone, (user.id, m.id))
        if not um:
            um = UserMilestone(user_id=user.id, milestone_id=m.id, status="locked", completed_types=[], best_scores={})
            db.add(um)
        if um.status != "completed":
            um.status = "available" if first_open and m.order <= first_open.order else "locked"
