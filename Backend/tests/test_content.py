from datetime import timedelta

from app.content.checker import check_content, lint_text
from app.content.pipeline import GenContext, run_generation
from app.content.schemas import KIND_SCHEMA
from app.core.config import get_settings
from app.db.models import UserWordState, utcnow
from app.llm.base import LLMClient, extract_json
from app.services.srs import GRADES, schedule


def test_lints_catch_known_errors():
    bad = {
        "She is a apple.": "en.a1.articles",
        "He go to school.": "en.a1.present_simple",
        "I didn't went home.": "en.a2.past_simple",
        "I can able to swim.": "en.b1.modals",
        "How many water?": "en.a2.countable",
        "i am happy": "global",
    }
    for text, rule in bad.items():
        assert rule in {i["rule_id"] for i in lint_text(text, "en")}, text


def test_lints_allow_correct_sentences():
    good = ["She is an engineer.", "Does he go to school?", "I didn't go home.", "I can swim.", "How much water?", "It is a university.", "An hour passed."]
    for text in good:
        assert lint_text(text, "en") == [], text


def test_checker_flags_script_and_answer_key():
    payload = {"title": "x", "cards": [{"front": "నీళ్ళు", "back": "water"}, {"front": "a", "back": "b"}]}
    issues = check_content("flashcards", payload, target="en", native="te", level="A1")
    assert any(i.startswith("script") for i in issues)
    quiz = {"title": "q", "questions": [{"id": "1", "type": "mcq", "prompt": "?", "options": ["a", "b"], "answer": "c"}]}
    assert any("not among" in i for i in check_content("quiz", quiz, target="en", native="te", level="A1"))


def test_mock_pipeline_produces_valid_approved_content_for_every_kind():
    for kind, schema in KIND_SCHEMA.items():
        for native, target, rules, themes in [("te", "en", ["en.a1.be_verb"], ["greetings"]), ("en", "te", ["te.a1.sov"], ["food"])]:
            ctx = GenContext(kind=kind, native=native, target=target, level="A1", milestone_title="T", milestone_level="A1", rule_ids=rules, themes=themes, seed="s")
            res = run_generation(ctx)
            schema.model_validate(res.payload)
            assert res.status == "approved", (kind, native, res.issues)


class _BadThenGood(LLMClient):
    """Returns rule-breaking content first, then correct content, to prove the regenerate loop works."""

    name = "fake"

    def __init__(self):
        super().__init__(get_settings())
        self.calls = 0

    def embed(self, texts):
        return [[0.0] for _ in texts]

    def _complete(self, *, prompt, system, model, temperature, max_tokens, json_mode):
        if "JudgeVerdict" in prompt or "Review this" in prompt:
            return '{"scores":{"correctness":0.95,"level_fit":0.9,"naturalness":0.9,"pedagogy":0.9,"cultural_fit":0.9,"safety":1}}'
        self.calls += 1
        front = "He go to school." if self.calls == 1 else "He goes to school."
        return '{"title":"t","cards":[{"front":"FRONT","back":"అతను బడికి వెళ్తాడు"},{"front":"water","back":"నీళ్ళు"},{"front":"rice","back":"అన్నం"},{"front":"milk","back":"పాలు"}]}'.replace("FRONT", front)


def test_pipeline_regenerates_after_rule_violation():
    llm = _BadThenGood()
    ctx = GenContext(kind="flashcards", native="te", target="en", level="A1", milestone_title="T", milestone_level="A1", rule_ids=["en.a1.present_simple"], themes=["family"])
    res = run_generation(ctx, llm=llm)
    assert res.status == "approved"
    assert res.attempts == 2
    assert res.payload["cards"][0]["front"] == "He goes to school."


def test_extract_json_handles_fences_and_trailing_commas():
    assert extract_json('```json\n{"a": [1, 2,],}\n```') == {"a": [1, 2]}


def test_sm2_schedule_grows_and_resets():
    s = UserWordState(user_id="u", word_id=1, ease=2.5, interval_days=0, reps=0, lapses=0, seen_count=0, correct_count=0, state="new")
    now = utcnow()
    schedule(s, GRADES["good"], now)
    assert s.interval_days == 1 and s.state == "review"
    schedule(s, GRADES["good"], now)
    schedule(s, GRADES["easy"], now)
    assert s.interval_days > 3
    schedule(s, GRADES["again"], now)
    assert s.state == "learning" and s.lapses == 1 and s.due_at - now < timedelta(hours=1)
