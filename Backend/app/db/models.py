import uuid
from datetime import UTC, date, datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def utcnow() -> datetime:
    return datetime.now(UTC)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    display_name: Mapped[str] = mapped_column(String(80))
    native_lang: Mapped[str] = mapped_column(String(8), default="te")
    target_lang: Mapped[str] = mapped_column(String(8), default="en")
    ui_lang: Mapped[str] = mapped_column(String(8), default="en")
    cefr_level: Mapped[str | None] = mapped_column(String(4))
    self_assessed_level: Mapped[str | None] = mapped_column(String(4))
    goals: Mapped[list[str]] = mapped_column(JSON, default=list)
    interests: Mapped[list[str]] = mapped_column(JSON, default=list)
    daily_goal_xp: Mapped[int] = mapped_column(Integer, default=30)
    preferred_mode: Mapped[str] = mapped_column(String(16), default="cloud")
    onboarded: Mapped[bool] = mapped_column(Boolean, default=False)
    avatar_seed: Mapped[str] = mapped_column(String(36), default=_uuid)

    @property
    def lang_pair(self) -> str:
        return f"{self.native_lang}-{self.target_lang}"


class Consent(Base):
    __tablename__ = "consents"
    __table_args__ = (UniqueConstraint("user_id", "kind"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(32))
    granted: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class PlacementSession(TimestampMixin, Base):
    __tablename__ = "placement_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    state: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(16), default="active")
    result_level: Mapped[str | None] = mapped_column(String(4))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Milestone(Base):
    __tablename__ = "milestones"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    lang_pair: Mapped[str] = mapped_column(String(8), index=True)
    order: Mapped[int] = mapped_column(Integer)
    unit: Mapped[str] = mapped_column(String(80))
    cefr_level: Mapped[str] = mapped_column(String(4))
    title: Mapped[str] = mapped_column(String(120))
    title_native: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text)
    icon: Mapped[str] = mapped_column(String(32), default="book")
    grammar_rule_ids: Mapped[list[str]] = mapped_column(JSON, default=list)
    vocab_themes: Mapped[list[str]] = mapped_column(JSON, default=list)
    activity_types: Mapped[list[str]] = mapped_column(JSON, default=list)
    skills: Mapped[list[str]] = mapped_column(JSON, default=list)


class UserMilestone(Base):
    __tablename__ = "user_milestones"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    milestone_id: Mapped[str] = mapped_column(ForeignKey("milestones.id"), primary_key=True)
    status: Mapped[str] = mapped_column(String(16), default="locked")
    completed_types: Mapped[list[str]] = mapped_column(JSON, default=list)
    best_scores: Mapped[dict[str, float]] = mapped_column(JSON, default=dict)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class GeneratedContent(TimestampMixin, Base):
    __tablename__ = "generated_content"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    milestone_id: Mapped[str | None] = mapped_column(ForeignKey("milestones.id"), index=True)
    kind: Mapped[str] = mapped_column(String(24), index=True)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(16), default="approved", index=True)
    judge_score: Mapped[float | None] = mapped_column(Float)
    judge_report: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    rule_issues: Mapped[list[str]] = mapped_column(JSON, default=list)
    attempts: Mapped[int] = mapped_column(Integer, default=1)
    difficulty: Mapped[int] = mapped_column(Integer, default=2)
    model: Mapped[str] = mapped_column(String(80), default="")
    content_hash: Mapped[str] = mapped_column(String(64), index=True)
    # First answer per question from instant checks; locked so learners can't probe for the key before submitting.
    first_answers: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)


class ActivityAttempt(TimestampMixin, Base):
    __tablename__ = "activity_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    content_id: Mapped[str | None] = mapped_column(ForeignKey("generated_content.id", ondelete="SET NULL"))
    milestone_id: Mapped[str | None] = mapped_column(ForeignKey("milestones.id"))
    activity_type: Mapped[str] = mapped_column(String(24), index=True)
    skill: Mapped[str] = mapped_column(String(16))
    score: Mapped[float] = mapped_column(Float)
    xp: Mapped[int] = mapped_column(Integer, default=0)
    duration_ms: Mapped[int] = mapped_column(Integer, default=0)
    answers: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    feedback: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)


class Word(Base):
    __tablename__ = "words"
    __table_args__ = (UniqueConstraint("lang", "lemma"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lang: Mapped[str] = mapped_column(String(8), index=True)
    lemma: Mapped[str] = mapped_column(String(120))
    translation: Mapped[str] = mapped_column(String(200))
    transliteration: Mapped[str] = mapped_column(String(200), default="")
    pos: Mapped[str] = mapped_column(String(24), default="")
    example: Mapped[str] = mapped_column(Text, default="")
    cefr: Mapped[str] = mapped_column(String(4), default="A1")


class UserWordState(Base):
    __tablename__ = "user_word_states"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    word_id: Mapped[int] = mapped_column(ForeignKey("words.id", ondelete="CASCADE"), primary_key=True)
    state: Mapped[str] = mapped_column(String(12), default="new")
    ease: Mapped[float] = mapped_column(Float, default=2.5)
    interval_days: Mapped[float] = mapped_column(Float, default=0.0)
    reps: Mapped[int] = mapped_column(Integer, default=0)
    lapses: Mapped[int] = mapped_column(Integer, default=0)
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    last_review_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    seen_count: Mapped[int] = mapped_column(Integer, default=0)
    correct_count: Mapped[int] = mapped_column(Integer, default=0)

    word: Mapped[Word] = relationship(lazy="joined")


class SkillMastery(Base):
    __tablename__ = "skill_mastery"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    skill: Mapped[str] = mapped_column(String(16), primary_key=True)
    mastery: Mapped[float] = mapped_column(Float, default=0.3)
    difficulty: Mapped[int] = mapped_column(Integer, default=2)
    samples: Mapped[int] = mapped_column(Integer, default=0)


class BanditArm(Base):
    __tablename__ = "bandit_arms"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    arm: Mapped[str] = mapped_column(String(24), primary_key=True)
    pulls: Mapped[int] = mapped_column(Integer, default=0)
    reward_sum: Mapped[float] = mapped_column(Float, default=0.0)


class BehaviorEvent(TimestampMixin, Base):
    __tablename__ = "behavior_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    type: Mapped[str] = mapped_column(String(40), index=True)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)


class PointsLedger(TimestampMixin, Base):
    __tablename__ = "points_ledger"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    amount: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str] = mapped_column(String(64))


class StreakDay(Base):
    __tablename__ = "streak_days"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    day: Mapped[date] = mapped_column(Date, primary_key=True)
    xp: Mapped[int] = mapped_column(Integer, default=0)
    activities: Mapped[int] = mapped_column(Integer, default=0)


class Badge(Base):
    __tablename__ = "badges"

    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    name_te: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(255))
    icon: Mapped[str] = mapped_column(String(32))
    tier: Mapped[str] = mapped_column(String(12), default="bronze")


class UserBadge(Base):
    __tablename__ = "user_badges"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    badge_id: Mapped[str] = mapped_column(ForeignKey("badges.id"), primary_key=True)
    awarded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class DailyGame(Base):
    __tablename__ = "daily_games"
    __table_args__ = (UniqueConstraint("day", "lang_pair"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    day: Mapped[date] = mapped_column(Date, index=True)
    lang_pair: Mapped[str] = mapped_column(String(8))
    payload: Mapped[dict[str, Any]] = mapped_column(JSON)


class DailyGameScore(TimestampMixin, Base):
    __tablename__ = "daily_game_scores"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    game_id: Mapped[str] = mapped_column(ForeignKey("daily_games.id", ondelete="CASCADE"), primary_key=True)
    score: Mapped[int] = mapped_column(Integer)
    correct: Mapped[int] = mapped_column(Integer)
    time_ms: Mapped[int] = mapped_column(Integer)


class ChatChannel(Base):
    __tablename__ = "chat_channels"

    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(String(255))
    lang_pair: Mapped[str | None] = mapped_column(String(8))
    emoji: Mapped[str] = mapped_column(String(8), default="#")


class ChatMessage(TimestampMixin, Base):
    __tablename__ = "chat_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    channel_id: Mapped[str] = mapped_column(ForeignKey("chat_channels.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    content: Mapped[str] = mapped_column(Text)
    is_ai: Mapped[bool] = mapped_column(Boolean, default=False)
    reply_to: Mapped[str | None] = mapped_column(String(36))

    user: Mapped[User | None] = relationship(lazy="joined")
