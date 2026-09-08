"""Generates (or reuses) personalised content per milestone, grades attempts, and drives progression."""

import difflib
import logging
import re
import unicodedata
from typing import Any

from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.content.pipeline import GenContext, GenerationResult, content_hash, run_generation
from app.content.prompts import LANG_NAME, WRITING_FEEDBACK_TEMPLATE
from app.content.schemas import ACTIVITY_SKILL, WritingFeedback
from app.core.config import get_settings
from app.db.models import ActivityAttempt, GeneratedContent, Milestone, User, UserMilestone, utcnow
from app.knowledge.loader import level_index, load_rulebook
from app.llm import LLMError, get_llm
from app.services import gamification as G
from app.services import learner as L
from app.services import srs

log = logging.getLogger(__name__)

QUESTION_KINDS = {"quiz", "reading", "listening"}
PASS_SCORE = 0.6
VIEW_ONLY = {"lesson", "cheatsheet"}


class ContentError(Exception):
    pass


# ---------------- generation ----------------

def build_context(db: Session, user: User, milestone: Milestone, kind: str) -> GenContext:
    skill = ACTIVITY_SKILL.get(kind, "grammar")
    # Learners above a milestone's level revisiting it still get content at the milestone's level.
    level = milestone.cefr_level if level_index(user.cefr_level) > level_index(milestone.cefr_level) else (user.cefr_level or milestone.cefr_level)
    return GenContext(
        kind=kind,
        native=user.native_lang,
        target=user.target_lang,
        level=level,
        milestone_title=milestone.title,
        milestone_level=milestone.cefr_level,
        rule_ids=milestone.grammar_rule_ids,
        themes=milestone.vocab_themes,
        difficulty=L.difficulty_for(db, user.id, skill),
        due_words=srs.words_for_context(db, user.id),
        weak_skills=L.weak_skills(db, user.id),
        interests=user.interests or [],
        seed=f"{user.id}:{milestone.id}:{kind}:{utcnow().isoformat()}",
    )


def _generate(ctx: GenContext) -> GenerationResult:
    result = run_generation(ctx)
    if result.status == "approved" or get_settings().llm_provider == "mock":
        return result
    # Never serve rejected content: fall back to deterministic content built from the authored rulebook.
    from app.llm.mock import MockProvider

    log.warning("content rejected after %s attempts (score=%.2f, issues=%s); using rulebook fallback", result.attempts, result.score, result.issues[:3])
    fb = run_generation(ctx, llm=MockProvider(get_settings()))
    fb.verdict = {**fb.verdict, "fallback_from": {"score": result.score, "issues": result.issues[:5]}}
    return fb


def _vocab_items(kind: str, payload: dict[str, Any]) -> list[dict[str, Any]]:
    if kind == "lesson":
        return payload.get("vocabulary", [])
    if kind == "flashcards":
        return payload.get("cards", [])
    if kind == "reading":
        return payload.get("glossary", [])
    return []


def get_or_create_content(db: Session, user: User, milestone: Milestone, kind: str, fresh: bool = False) -> GeneratedContent:
    if kind not in milestone.activity_types and kind != "cheatsheet":
        raise ContentError(f"'{kind}' is not part of this milestone")
    um = db.get(UserMilestone, (user.id, milestone.id))
    if not um or um.status == "locked":
        raise ContentError("This milestone is locked")

    if not fresh:
        q = (
            select(GeneratedContent)
            .where(GeneratedContent.user_id == user.id, GeneratedContent.milestone_id == milestone.id, GeneratedContent.kind == kind, GeneratedContent.status == "approved")
            .order_by(GeneratedContent.created_at.desc())
        )
        if kind not in VIEW_ONLY:
            q = q.where(~exists().where(ActivityAttempt.content_id == GeneratedContent.id))
        if existing := db.scalars(q).first():
            return existing

    return generate_and_store(db, user, milestone, kind)


def generate_and_store(db: Session, user: User, milestone: Milestone, kind: str) -> GeneratedContent:
    ctx = build_context(db, user, milestone, kind)
    result = _generate(ctx)
    if not result.payload:
        raise ContentError("Content generation is unavailable right now. Please try again.")
    row = GeneratedContent(
        user_id=user.id,
        milestone_id=milestone.id,
        kind=kind,
        payload=result.payload,
        status="approved",
        judge_score=result.score,
        judge_report=result.verdict,
        rule_issues=result.issues,
        attempts=result.attempts,
        difficulty=ctx.difficulty,
        model=result.model,
        content_hash=content_hash(result.payload),
    )
    db.add(row)
    srs.register_words(db, user.id, user.target_lang, _vocab_items(kind, result.payload))
    L.log_event(db, user.id, "content_generated", {"kind": kind, "milestone": milestone.id, "score": result.score, "attempts": result.attempts, "model": result.model})
    db.commit()
    return row


def public_payload(content: GeneratedContent) -> dict[str, Any]:
    """Strip answer keys so grading stays server-side (keeps leaderboards honest)."""
    p = dict(content.payload)
    if content.kind in QUESTION_KINDS:
        p["questions"] = [{k: v for k, v in q.items() if k not in {"answer", "explanation"}} for q in p.get("questions", [])]
    return p


# ---------------- grading ----------------

def _norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s or "").strip().lower()
    return re.sub(r"[\s.,!?;:'\"“”‘’]+", " ", s).strip()


def _grade_questions(questions: list[dict[str, Any]], answers: dict[str, str]) -> tuple[float, list[dict[str, Any]]]:
    results, total = [], 0.0
    for q in questions:
        given = answers.get(q["id"], "")
        if q["type"] == "translate":
            ratio = difflib.SequenceMatcher(None, _norm(given), _norm(q["answer"])).ratio()
            credit = 1.0 if ratio >= 0.85 else (0.5 if ratio >= 0.6 else 0.0)
        else:
            credit = 1.0 if _norm(given) == _norm(q["answer"]) else 0.0
        total += credit
        results.append({"id": q["id"], "correct": credit >= 1.0, "credit": credit, "given": given, "expected": q["answer"], "explanation": q.get("explanation", "")})
    return (total / len(questions) if questions else 0.0), results


def _writing_feedback(db: Session, user: User, content: GeneratedContent, text: str) -> WritingFeedback:
    p = content.payload
    m = db.get(Milestone, content.milestone_id) if content.milestone_id else None
    rules = "\n".join(r.as_prompt() for r in load_rulebook(user.target_lang).many(m.grammar_rule_ids if m else []))
    prompt = WRITING_FEEDBACK_TEMPLATE.format(
        native=LANG_NAME[user.native_lang], target=LANG_NAME[user.target_lang], level=user.cefr_level or "A1",
        prompt=p.get("prompt", ""), target_words=", ".join(p.get("target_words", [])), text=text[:4000], rules=rules,
    )
    hints = {"text": text, "target_words": p.get("target_words", []), "min_words": p.get("min_words", 15), "target": user.target_lang, "native": user.native_lang}
    try:
        return get_llm().structured(prompt, WritingFeedback, task="fast", temperature=0.2, hints=hints)
    except LLMError:
        from app.llm.mock import MockProvider

        return MockProvider(get_settings()).structured(prompt, WritingFeedback, hints=hints)


def check_answer(db: Session, content: GeneratedContent, question_id: str, answer: str) -> dict[str, Any]:
    if content.kind not in QUESTION_KINDS:
        raise ContentError("This activity has no questions")
    q = next((q for q in content.payload.get("questions", []) if q["id"] == question_id), None)
    if q is None:
        raise ContentError("Unknown question")
    first = dict(content.first_answers or {})
    first.setdefault(question_id, answer[:500])
    content.first_answers = first
    db.commit()
    _, results = _grade_questions([q], {question_id: first[question_id]})
    return results[0]


def submit(db: Session, user: User, content: GeneratedContent, answers: dict[str, Any], duration_ms: int) -> dict[str, Any]:
    kind = content.kind
    results: list[dict[str, Any]] = []
    feedback: dict[str, Any] = {}

    if kind in QUESTION_KINDS:
        answers = {**answers, **(content.first_answers or {})}
        score, results = _grade_questions(content.payload.get("questions", []), {k: str(v) for k, v in answers.items()})
        for q, r in zip(content.payload.get("questions", []), results, strict=True):
            if q.get("skill") == "vocabulary":
                m = re.search(r"“(.+?)”", q["prompt"])
                if m:
                    srs.grade_term(db, user.id, user.target_lang, m.group(1), r["correct"])
    elif kind == "flashcards":
        grades = {str(k): str(v) for k, v in answers.items() if str(v) in srs.GRADES}
        for card in content.payload.get("cards", []):
            g = grades.get(card["front"])
            if g:
                _review_term(db, user, card["front"], srs.GRADES[g])
        score = (sum(1 for g in grades.values() if g in {"good", "easy"}) / len(grades)) if grades else 0.0
    elif kind == "writing":
        text = str(answers.get("text", ""))[:4000]
        if len(text.split()) < 3:
            raise ContentError("Please write at least a few words.")
        fb = _writing_feedback(db, user, content, text)
        score, feedback = fb.score, fb.model_dump()
    else:
        score = 1.0

    score = round(max(0.0, min(1.0, score)), 3)
    skill = ACTIVITY_SKILL.get(kind, "grammar")
    xp = G.activity_xp(kind, score)
    attempt = ActivityAttempt(
        user_id=user.id, content_id=content.id, milestone_id=content.milestone_id, activity_type=kind, skill=skill,
        score=score, xp=xp, duration_ms=max(0, duration_ms), answers=answers, feedback={"results": results, **feedback},
    )
    db.add(attempt)
    if kind not in VIEW_ONLY:
        L.update_mastery(db, user.id, skill, score)
        L.update_bandit(db, user.id, kind, score)
    G.award_xp(db, user.id, xp, f"activity:{kind}")
    milestone_done, unlocked = _progress(db, user, content, kind, score)
    if milestone_done:
        G.award_xp(db, user.id, 50, "milestone", count_activity=False)
    L.log_event(db, user.id, "activity_submitted", {"kind": kind, "score": score, "duration_ms": duration_ms, "content_id": content.id})
    badges = G.check_badges(db, user)
    db.commit()
    current, _ = G.streaks(db, user.id)
    return {
        "attempt_id": attempt.id, "score": score, "xp": xp + (50 if milestone_done else 0), "results": results, "feedback": feedback,
        "passed": score >= PASS_SCORE or kind in VIEW_ONLY, "milestone_completed": milestone_done, "unlocked_milestone": unlocked,
        "new_badges": badges, "streak": current, "today_xp": G.today_xp(db, user.id), "daily_goal_xp": user.daily_goal_xp,
    }


def _review_term(db: Session, user: User, term: str, grade: int) -> None:
    from app.db.models import UserWordState, Word

    word = db.scalar(select(Word).where(Word.lang == user.target_lang, Word.lemma == term))
    if word and (st := db.get(UserWordState, (user.id, word.id))):
        srs.schedule(st, grade)


def _progress(db: Session, user: User, content: GeneratedContent, kind: str, score: float) -> tuple[bool, str | None]:
    if not content.milestone_id:
        return False, None
    um = db.get(UserMilestone, (user.id, content.milestone_id))
    m = db.get(Milestone, content.milestone_id)
    if not um or not m:
        return False, None
    best = dict(um.best_scores or {})
    best[kind] = max(best.get(kind, 0.0), score)
    um.best_scores = best
    if (score >= PASS_SCORE or kind in VIEW_ONLY) and kind not in (um.completed_types or []) and kind in m.activity_types:
        um.completed_types = [*(um.completed_types or []), kind]
    if um.status == "completed" or not set(m.activity_types) <= set(um.completed_types):
        return False, None
    um.status = "completed"
    um.completed_at = utcnow()
    nxt = db.scalar(select(Milestone).where(Milestone.lang_pair == m.lang_pair, Milestone.order > m.order).order_by(Milestone.order))
    if nxt:
        num = db.get(UserMilestone, (user.id, nxt.id))
        if num and num.status == "locked":
            num.status = "available"
    return True, nxt.id if nxt else None


# ---------------- recommendations ----------------

def current_milestone(db: Session, user: User) -> Milestone | None:
    rows = db.execute(
        select(Milestone, UserMilestone)
        .join(UserMilestone, (UserMilestone.milestone_id == Milestone.id) & (UserMilestone.user_id == user.id))
        .where(Milestone.lang_pair == user.lang_pair)
        .order_by(Milestone.order)
    ).all()
    lvl = level_index(user.cefr_level)
    open_rows = [(m, um) for m, um in rows if um.status == "available"]
    at_level = [m for m, _ in open_rows if level_index(m.cefr_level) >= lvl]
    return (at_level or [m for m, _ in open_rows] or [None])[0]


def recommend_next(db: Session, user: User) -> dict[str, Any] | None:
    m = current_milestone(db, user)
    if not m:
        return None
    um = db.get(UserMilestone, (user.id, m.id))
    done = set(um.completed_types or []) if um else set()
    if "lesson" in m.activity_types and "lesson" not in done:
        return {"milestone_id": m.id, "milestone_title": m.title, "kind": "lesson", "reason": "start"}
    remaining = [k for k in m.activity_types if k not in done and k != "lesson"]
    if remaining:
        kind = L.choose_activity(db, user.id, remaining)
        return {"milestone_id": m.id, "milestone_title": m.title, "kind": kind, "reason": "adaptive"}
    return {"milestone_id": m.id, "milestone_title": m.title, "kind": L.choose_activity(db, user.id, [k for k in m.activity_types if k != "lesson"]), "reason": "practice"}


def prefetch(db: Session, user: User, max_items: int = 3) -> list[str]:
    """Pre-generate upcoming content (e.g. overnight while the device charges) so it's ready offline."""
    made: list[str] = []
    m = current_milestone(db, user)
    if not m:
        return made
    nxt = db.scalar(select(Milestone).where(Milestone.lang_pair == m.lang_pair, Milestone.order > m.order).order_by(Milestone.order))
    targets = [(m, k) for k in m.activity_types] + ([(nxt, "lesson")] if nxt else [])
    for ms, kind in targets:
        if len(made) >= max_items:
            break
        um = db.get(UserMilestone, (user.id, ms.id))
        if not um or um.status == "locked":
            continue
        q = select(GeneratedContent.id).where(GeneratedContent.user_id == user.id, GeneratedContent.milestone_id == ms.id, GeneratedContent.kind == kind)
        if kind not in VIEW_ONLY:
            q = q.where(~exists().where(ActivityAttempt.content_id == GeneratedContent.id))
        if not db.scalar(q):
            try:
                generate_and_store(db, user, ms, kind)
                made.append(f"{ms.id}:{kind}")
            except ContentError as e:
                log.warning("prefetch failed: %s", e)
    return made
