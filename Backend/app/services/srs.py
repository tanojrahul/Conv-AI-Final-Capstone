"""Spaced repetition (SM-2 variant) + vocabulary registration so learned words resurface in later activities."""

from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import UserWordState, Word, utcnow
from app.db.utils import as_utc

GRADES = {"again": 0, "hard": 1, "good": 2, "easy": 3}
MASTERED_DAYS = 21


def schedule(s: UserWordState, grade: int, now: datetime | None = None) -> UserWordState:
    now = now or utcnow()
    s.seen_count = (s.seen_count or 0) + 1
    s.last_review_at = now
    if grade == 0:
        s.lapses = (s.lapses or 0) + 1
        s.reps = 0
        s.ease = max(1.3, (s.ease or 2.5) - 0.2)
        s.interval_days = 10 / 1440
        s.state = "learning"
    else:
        s.correct_count = (s.correct_count or 0) + 1
        if s.reps == 0:
            interval = 1.0 if grade >= 2 else 0.5
        elif s.reps == 1:
            interval = 3.0 if grade >= 2 else 1.5
        else:
            interval = max(1.0, s.interval_days) * s.ease * {1: 0.8, 2: 1.0, 3: 1.3}[grade]
        s.ease = max(1.3, s.ease + {1: -0.15, 2: 0.0, 3: 0.15}[grade])
        s.reps += 1
        s.interval_days = round(interval, 3)
        s.state = "mastered" if interval >= MASTERED_DAYS else ("review" if interval >= 1 else "learning")
    s.due_at = now + timedelta(days=s.interval_days)
    return s


def register_words(db: Session, user_id: str, lang: str, items: list[dict]) -> int:
    """Upsert vocabulary from generated content and start tracking it for this learner."""
    added = 0
    for it in items:
        term = (it.get("term") or it.get("front") or "").strip()
        meaning = (it.get("translation") or it.get("back") or "").strip()
        if not term or not meaning or len(term) > 120:
            continue
        word = db.scalar(select(Word).where(Word.lang == lang, Word.lemma == term))
        if not word:
            word = Word(lang=lang, lemma=term, translation=meaning[:200], transliteration=(it.get("transliteration") or "")[:200], pos=(it.get("pos") or "")[:24], example=it.get("example") or "")
            db.add(word)
            db.flush()
        if not db.get(UserWordState, (user_id, word.id)):
            db.add(UserWordState(user_id=user_id, word_id=word.id))
            added += 1
    return added


def due_states(db: Session, user_id: str, limit: int = 20) -> list[UserWordState]:
    stmt = (
        select(UserWordState)
        .where(UserWordState.user_id == user_id, UserWordState.due_at <= utcnow(), UserWordState.state != "mastered")
        .order_by(UserWordState.due_at)
        .limit(limit)
    )
    return list(db.scalars(stmt).unique())


def due_count(db: Session, user_id: str) -> int:
    return len(due_states(db, user_id, limit=500))


def words_for_context(db: Session, user_id: str, limit: int = 6) -> list[dict[str, str]]:
    """Due words first, then the weakest seen words — injected into new generations for retention."""
    states = due_states(db, user_id, limit)
    if len(states) < limit:
        weak = db.scalars(
            select(UserWordState)
            .where(UserWordState.user_id == user_id, UserWordState.seen_count > 0)
            .order_by(UserWordState.correct_count * 1.0 / UserWordState.seen_count)
            .limit(limit - len(states))
        ).unique()
        seen = {s.word_id for s in states}
        states += [s for s in weak if s.word_id not in seen]
    return [{"term": s.word.lemma, "translation": s.word.translation, "transliteration": s.word.transliteration, "example": s.word.example} for s in states]


def grade_term(db: Session, user_id: str, lang: str, term: str, correct: bool) -> None:
    word = db.scalar(select(Word).where(Word.lang == lang, Word.lemma == term))
    if not word:
        return
    st = db.get(UserWordState, (user_id, word.id))
    if st:
        due = as_utc(st.due_at)
        # Only reschedule on implicit exposure if the card is due, so quizzes don't inflate intervals.
        if not correct or due <= utcnow():
            schedule(st, GRADES["good"] if correct else GRADES["again"])
