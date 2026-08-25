"""Structured outputs the LLM must return. Shared by the generator, judge, mock provider and API."""

from typing import Literal

from pydantic import BaseModel, Field

ActivityKind = Literal["lesson", "flashcards", "quiz", "reading", "writing", "cheatsheet", "listening"]
Skill = Literal["reading", "writing", "listening", "speaking", "vocabulary", "grammar"]

ACTIVITY_SKILL: dict[str, Skill] = {
    "lesson": "grammar",
    "flashcards": "vocabulary",
    "quiz": "grammar",
    "reading": "reading",
    "writing": "writing",
    "cheatsheet": "grammar",
    "listening": "listening",
}


class VocabItem(BaseModel):
    term: str = Field(description="Word/phrase in the target language")
    translation: str = Field(description="Meaning in the learner's native language")
    transliteration: str = Field(default="", description="Romanised pronunciation if the term is in Telugu script")
    pos: str = Field(default="", description="Part of speech")
    example: str = Field(default="", description="Short example sentence in the target language")


class Example(BaseModel):
    target: str
    native: str
    transliteration: str = ""
    note: str = ""


class Mistake(BaseModel):
    wrong: str
    right: str
    why: str = Field(description="Explanation in the learner's native language")


class LessonContent(BaseModel):
    title: str
    objective: str = Field(description="One-line goal, in the native language")
    explanation: str = Field(description="Teaching explanation in the native language, 2-4 short paragraphs")
    key_points: list[str] = Field(min_length=2, max_length=6)
    examples: list[Example] = Field(min_length=3, max_length=8)
    vocabulary: list[VocabItem] = Field(min_length=4, max_length=12)
    common_mistakes: list[Mistake] = Field(default_factory=list, max_length=4)


class Flashcard(BaseModel):
    front: str = Field(description="Target-language term")
    back: str = Field(description="Native-language meaning")
    transliteration: str = ""
    example: str = ""


class FlashcardDeck(BaseModel):
    title: str
    cards: list[Flashcard] = Field(min_length=4, max_length=20)


class QuizQuestion(BaseModel):
    id: str
    type: Literal["mcq", "fill_blank", "translate", "true_false"]
    prompt: str
    options: list[str] = Field(default_factory=list)
    answer: str
    explanation: str = Field(default="", description="Why, in the native language")
    skill: Skill = "grammar"


class Quiz(BaseModel):
    title: str
    questions: list[QuizQuestion] = Field(min_length=3, max_length=15)


class ReadingActivity(BaseModel):
    title: str
    passage: str = Field(description="Passage in the target language, sized to CEFR level")
    passage_translation: str
    glossary: list[VocabItem] = Field(default_factory=list, max_length=10)
    questions: list[QuizQuestion] = Field(min_length=2, max_length=8)


class ListeningActivity(BaseModel):
    title: str
    script: str = Field(description="Short dialogue/monologue in the target language, read aloud by TTS")
    script_translation: str
    questions: list[QuizQuestion] = Field(min_length=2, max_length=6)


class WritingActivity(BaseModel):
    title: str
    prompt: str = Field(description="Task in the target language")
    prompt_native: str
    hints: list[str] = Field(default_factory=list, max_length=5)
    target_words: list[str] = Field(default_factory=list, max_length=8)
    min_words: int = 15
    sample_answer: str


class CheatsheetItem(BaseModel):
    target: str
    native: str
    note: str = ""


class CheatsheetSection(BaseModel):
    heading: str
    items: list[CheatsheetItem] = Field(min_length=1, max_length=12)


class Cheatsheet(BaseModel):
    title: str
    sections: list[CheatsheetSection] = Field(min_length=1, max_length=6)


KIND_SCHEMA: dict[str, type[BaseModel]] = {
    "lesson": LessonContent,
    "flashcards": FlashcardDeck,
    "quiz": Quiz,
    "reading": ReadingActivity,
    "listening": ListeningActivity,
    "writing": WritingActivity,
    "cheatsheet": Cheatsheet,
}


class JudgeScores(BaseModel):
    correctness: float = Field(ge=0, le=1)
    level_fit: float = Field(ge=0, le=1)
    naturalness: float = Field(ge=0, le=1)
    pedagogy: float = Field(ge=0, le=1)
    cultural_fit: float = Field(ge=0, le=1)
    safety: float = Field(ge=0, le=1)


class JudgeVerdict(BaseModel):
    scores: JudgeScores
    issues: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)

    @property
    def overall(self) -> float:
        s = self.scores
        # Safety and correctness are gating: a low score there sinks the item.
        weighted = (
            0.3 * s.correctness + 0.2 * s.level_fit + 0.15 * s.naturalness + 0.15 * s.pedagogy + 0.1 * s.cultural_fit + 0.1 * s.safety
        )
        return round(min(weighted, s.safety, s.correctness + 0.15), 3)


class WritingError(BaseModel):
    original: str
    correction: str
    rule: str = ""
    explanation: str = Field(description="In the learner's native language")


class WritingFeedback(BaseModel):
    score: float = Field(ge=0, le=1)
    corrected_text: str
    errors: list[WritingError] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    encouragement: str


class TutorReply(BaseModel):
    answer: str
    examples: list[Example] = Field(default_factory=list, max_length=4)
    related_rule_ids: list[str] = Field(default_factory=list)


class ModerationResult(BaseModel):
    allowed: bool
    reason: str = ""


class StudyPlanDay(BaseModel):
    day: str
    focus: str
    activities: list[str]
    minutes: int


class StudyPlan(BaseModel):
    summary: str
    days: list[StudyPlanDay] = Field(min_length=1, max_length=7)
    tips: list[str] = Field(default_factory=list, max_length=5)
