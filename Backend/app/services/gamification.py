import random
from datetime import date, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import (
    ActivityAttempt,
    Badge,
    ChatMessage,
    DailyGame,
    DailyGameScore,
    PointsLedger,
    StreakDay,
    User,
    UserBadge,
    UserMilestone,
    UserWordState,
    utcnow,
)
from app.db.utils import day_start_utc, today
from app.knowledge.loader import all_vocab


def activity_xp(kind: str, score: float) -> int:
    if kind in {"lesson", "cheatsheet"}:
        return 10 if kind == "lesson" else 3
    return 5 + round(15 * score) + (5 if score >= 0.999 else 0)


def award_xp(db: Session, user_id: str, amount: int, reason: str, count_activity: bool = True) -> None:
    if amount <= 0:
        return
    db.add(PointsLedger(user_id=user_id, amount=amount, reason=reason))
    d = today()
    day = db.get(StreakDay, (user_id, d))
    if not day:
        day = StreakDay(user_id=user_id, day=d, xp=0, activities=0)
        db.add(day)
    day.xp += amount
    if count_activity:
        day.activities += 1


def _days(db: Session, user_id: str) -> set[date]:
    return set(db.scalars(select(StreakDay.day).where(StreakDay.user_id == user_id, StreakDay.xp > 0)))


def streaks(db: Session, user_id: str) -> tuple[int, int]:
    days = _days(db, user_id)
    d = today()
    if d not in days:
        d -= timedelta(days=1)
    current = 0
    while d in days:
        current += 1
        d -= timedelta(days=1)
    longest, run, prev = 0, 0, None
    for day in sorted(days):
        run = run + 1 if prev and day - prev == timedelta(days=1) else 1
        longest = max(longest, run)
        prev = day
    return current, longest


def total_xp(db: Session, user_id: str) -> int:
    return int(db.scalar(select(func.coalesce(func.sum(PointsLedger.amount), 0)).where(PointsLedger.user_id == user_id)) or 0)


def today_xp(db: Session, user_id: str) -> int:
    day = db.get(StreakDay, (user_id, today()))
    return day.xp if day else 0


def words_learned(db: Session, user_id: str) -> int:
    return int(db.scalar(select(func.count()).select_from(UserWordState).where(UserWordState.user_id == user_id, UserWordState.state.in_(["review", "mastered"]))) or 0)


def level_from_xp(xp: int) -> dict[str, int]:
    # Quadratic curve: level n needs 50*n^2 XP.
    lvl = int((xp / 50) ** 0.5) + 1
    floor, ceil = 50 * (lvl - 1) ** 2, 50 * lvl**2
    return {"level": lvl, "into_level": xp - floor, "level_span": ceil - floor}


def check_badges(db: Session, user: User) -> list[dict[str, Any]]:
    db.flush()
    owned = set(db.scalars(select(UserBadge.badge_id).where(UserBadge.user_id == user.id)))
    current, _ = streaks(db, user.id)
    attempts = int(db.scalar(select(func.count()).select_from(ActivityAttempt).where(ActivityAttempt.user_id == user.id)) or 0)
    perfect = bool(db.scalar(select(func.count()).select_from(ActivityAttempt).where(ActivityAttempt.user_id == user.id, ActivityAttempt.score >= 0.999, ActivityAttempt.activity_type.notin_(["lesson", "cheatsheet"]))))
    milestones = int(db.scalar(select(func.count()).select_from(UserMilestone).where(UserMilestone.user_id == user.id, UserMilestone.status == "completed")) or 0)
    words = words_learned(db, user.id)
    xp = total_xp(db, user.id)
    played = bool(db.scalar(select(func.count()).select_from(DailyGameScore).where(DailyGameScore.user_id == user.id)))
    posts = int(db.scalar(select(func.count()).select_from(ChatMessage).where(ChatMessage.user_id == user.id)) or 0)
    earned = {
        "first_steps": attempts >= 1,
        "streak_3": current >= 3,
        "streak_7": current >= 7,
        "streak_30": current >= 30,
        "words_25": words >= 25,
        "words_100": words >= 100,
        "perfect_score": perfect,
        "milestone_1": milestones >= 1,
        "milestone_5": milestones >= 5,
        "daily_goal": today_xp(db, user.id) >= user.daily_goal_xp,
        "game_player": played,
        "community_voice": posts >= 10,
        "xp_1000": xp >= 1000,
    }
    new = []
    for bid, ok in earned.items():
        if ok and bid not in owned and (badge := db.get(Badge, bid)):
            db.add(UserBadge(user_id=user.id, badge_id=bid, awarded_at=utcnow()))
            new.append({"id": badge.id, "name": badge.name, "name_te": badge.name_te, "icon": badge.icon, "tier": badge.tier, "description": badge.description})
    return new


def leaderboard(db: Session, me: User, scope: str, period: str, limit: int = 50) -> dict[str, Any]:
    stmt = select(User.id, User.display_name, User.avatar_seed, User.native_lang, User.target_lang, func.sum(PointsLedger.amount).label("xp")).join(PointsLedger, PointsLedger.user_id == User.id)
    if period == "week":
        monday = today() - timedelta(days=today().weekday())
        stmt = stmt.where(PointsLedger.created_at >= day_start_utc(monday))
    if scope == "pair":
        stmt = stmt.where(User.native_lang == me.native_lang, User.target_lang == me.target_lang)
    rows = db.execute(stmt.group_by(User.id).order_by(func.sum(PointsLedger.amount).desc())).all()
    entries = [{"rank": i + 1, "user_id": r.id, "name": r.display_name, "avatar_seed": r.avatar_seed, "pair": f"{r.native_lang}-{r.target_lang}", "xp": int(r.xp), "is_me": r.id == me.id} for i, r in enumerate(rows)]
    mine = next((e for e in entries if e["is_me"]), None)
    return {"scope": scope, "period": period, "entries": entries[:limit], "me": mine, "total": len(entries)}


# ---------- Daily game: "Word Rush" — the same 10 items for everyone on a language pair each day ----------

def daily_game(db: Session, lang_pair: str) -> DailyGame:
    d = today()
    game = db.scalar(select(DailyGame).where(DailyGame.day == d, DailyGame.lang_pair == lang_pair))
    if game:
        return game
    target = lang_pair.split("-")[1]
    rng = random.Random(f"{d.isoformat()}:{lang_pair}")
    vocab = [v.oriented(target) for v in all_vocab()]
    picks = rng.sample(vocab, 10)
    items = []
    for i, v in enumerate(picks):
        distract = rng.sample([x["translation"] for x in vocab if x["translation"] != v["translation"]], 3)
        opts = distract + [v["translation"]]
        rng.shuffle(opts)
        items.append({"id": f"g{i}", "prompt": v["term"], "transliteration": v["transliteration"] if target == "te" else "", "options": opts, "answer": v["translation"]})
    game = DailyGame(day=d, lang_pair=lang_pair, payload={"title": "Word Rush", "time_limit_s": 60, "items": items})
    db.add(game)
    db.commit()
    return game


def score_game(game: DailyGame, answers: dict[str, str], time_ms: int) -> tuple[int, int, list[dict[str, Any]]]:
    results, correct = [], 0
    for it in game.payload["items"]:
        ok = answers.get(it["id"]) == it["answer"]
        correct += ok
        results.append({"id": it["id"], "correct": ok, "expected": it["answer"]})
    limit = game.payload["time_limit_s"] * 1000
    speed_bonus = max(0, limit - max(0, time_ms)) // 1000 * 2 if correct else 0
    return correct * 100 + speed_bonus, correct, results


def game_leaderboard(db: Session, game: DailyGame, me: User, limit: int = 20) -> list[dict[str, Any]]:
    rows = db.execute(
        select(User.id, User.display_name, User.avatar_seed, DailyGameScore.score, DailyGameScore.time_ms)
        .join(DailyGameScore, DailyGameScore.user_id == User.id)
        .where(DailyGameScore.game_id == game.id)
        .order_by(DailyGameScore.score.desc(), DailyGameScore.time_ms)
        .limit(limit)
    ).all()
    return [{"rank": i + 1, "name": r.display_name, "avatar_seed": r.avatar_seed, "score": r.score, "time_ms": r.time_ms, "is_me": r.id == me.id} for i, r in enumerate(rows)]
