from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

Lang = Literal["te", "en"]
Level = Literal["A1", "A2", "B1", "B2", "C1"]
ConsentKind = Literal["training_data", "analytics", "voice_recordings"]
CONSENT_KINDS: tuple[str, ...] = ("training_data", "analytics", "voice_recordings")


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=80)
    native_lang: Lang = "te"
    target_lang: Lang = "en"
    ui_lang: Lang = "te"

    @model_validator(mode="after")
    def _pair(self):
        if self.native_lang == self.target_lang:
            raise ValueError("Native and target language must differ")
        return self


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    display_name: str
    native_lang: str
    target_lang: str
    ui_lang: str
    cefr_level: str | None
    self_assessed_level: str | None
    goals: list[str]
    interests: list[str]
    daily_goal_xp: int
    preferred_mode: str
    onboarded: bool
    avatar_seed: str
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    ui_lang: Lang | None = None
    daily_goal_xp: int | None = Field(default=None, ge=10, le=500)
    preferred_mode: Literal["cloud", "device", "auto"] | None = None
    goals: list[str] | None = Field(default=None, max_length=10)
    interests: list[str] | None = Field(default=None, max_length=15)
    self_assessed_level: Level | None = None


class ConsentsIn(BaseModel):
    consents: dict[ConsentKind, bool]


class PlacementStartIn(BaseModel):
    self_assessed_level: Level | None = None


class PlacementAnswerIn(BaseModel):
    session_id: str
    item_id: str
    choice: str = Field(max_length=300)


class SubmitIn(BaseModel):
    answers: dict[str, Any] = Field(default_factory=dict)
    duration_ms: int = Field(default=0, ge=0, le=3_600_000)


class CheckIn(BaseModel):
    question_id: str = Field(max_length=80)
    answer: str = Field(max_length=500)


class ReviewIn(BaseModel):
    word_id: int
    grade: Literal["again", "hard", "good", "easy"]


class GameSubmitIn(BaseModel):
    answers: dict[str, str]
    time_ms: int = Field(ge=0, le=600_000)


class MessageIn(BaseModel):
    content: str = Field(min_length=1, max_length=2000)
