"""Loads the authored, static knowledge: rulebooks, CEFR descriptors, vocab bank, curriculum, placement bank."""

from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any

import yaml

from app.core.config import DATA_DIR

CEFR_ORDER = ["A1", "A2", "B1", "B2", "C1"]
SUPPORTED_PAIRS = {("te", "en"), ("en", "te")}


def _load(path: str) -> Any:
    with open(DATA_DIR / path, encoding="utf-8") as f:
        return yaml.safe_load(f)


@dataclass(frozen=True)
class Lint:
    pattern: str
    message: str
    exceptions: tuple[str, ...] = ()
    case_sensitive: bool = False
    rule_id: str = ""


@dataclass(frozen=True)
class Rule:
    id: str
    cefr: str
    title: str
    title_native: str
    summary: str
    summary_native: str
    examples: tuple[dict[str, str], ...] = ()
    common_errors: tuple[dict[str, str], ...] = ()
    lints: tuple[Lint, ...] = ()

    def as_prompt(self) -> str:
        ex = "; ".join(f"{e['target']} = {e['native']}" for e in self.examples)
        errs = "; ".join(f"✗ {e['wrong']} → ✓ {e['right']}" for e in self.common_errors)
        return f"[{self.id}] ({self.cefr}) {self.title}: {self.summary}\n  Examples: {ex}\n  Common errors: {errs or '-'}"

    def public(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "cefr": self.cefr,
            "title": self.title,
            "title_native": self.title_native,
            "summary": self.summary,
            "summary_native": self.summary_native,
            "examples": list(self.examples),
            "common_errors": list(self.common_errors),
        }


@dataclass
class Rulebook:
    lang: str
    rules: dict[str, Rule] = field(default_factory=dict)
    global_lints: list[Lint] = field(default_factory=list)

    def get(self, rule_id: str) -> Rule | None:
        return self.rules.get(rule_id)

    def many(self, ids: list[str]) -> list[Rule]:
        return [r for i in ids if (r := self.rules.get(i))]

    @property
    def lints(self) -> list[Lint]:
        return [lint for r in self.rules.values() for lint in r.lints] + self.global_lints


def _lint(d: dict[str, Any], rule_id: str = "") -> Lint:
    return Lint(
        pattern=d["pattern"],
        message=d["message"],
        exceptions=tuple(d.get("exceptions") or ()),
        case_sensitive=bool(d.get("case_sensitive", False)),
        rule_id=rule_id,
    )


@lru_cache
def load_rulebook(target_lang: str) -> Rulebook:
    fname = {"en": "rulebook/en_for_te.yaml", "te": "rulebook/te_for_en.yaml"}[target_lang]
    raw = _load(fname)
    book = Rulebook(lang=target_lang, global_lints=[_lint(x, "global") for x in raw.get("global_lints") or []])
    for r in raw["rules"]:
        book.rules[r["id"]] = Rule(
            id=r["id"],
            cefr=r["cefr"],
            title=r["title"],
            title_native=r["title_native"],
            summary=r["summary"],
            summary_native=r["summary_native"],
            examples=tuple(r.get("examples") or ()),
            common_errors=tuple(r.get("common_errors") or ()),
            lints=tuple(_lint(x, r["id"]) for x in r.get("lints") or ()),
        )
    return book


@lru_cache
def load_cefr() -> dict[str, Any]:
    return _load("rulebook/cefr.yaml")["levels"]


@dataclass(frozen=True)
class VocabEntry:
    theme: str
    en: str
    te: str
    tr: str
    pos: str
    cefr: str
    ex_en: str
    ex_te: str

    def oriented(self, target_lang: str) -> dict[str, str]:
        if target_lang == "en":
            return {"term": self.en, "translation": self.te, "transliteration": self.tr, "pos": self.pos, "example": self.ex_en, "example_native": self.ex_te, "cefr": self.cefr}
        return {"term": self.te, "translation": self.en, "transliteration": self.tr, "pos": self.pos, "example": self.ex_te, "example_native": self.ex_en, "cefr": self.cefr}


@lru_cache
def load_vocab() -> dict[str, tuple[VocabEntry, ...]]:
    raw = _load("seed/vocab.yaml")["themes"]
    return {theme: tuple(VocabEntry(theme, *[str(x) for x in row]) for row in rows) for theme, rows in raw.items()}


def all_vocab() -> list[VocabEntry]:
    return [v for rows in load_vocab().values() for v in rows]


@lru_cache
def load_curriculum() -> dict[str, list[dict[str, Any]]]:
    return _load("curriculum/milestones.yaml")["pairs"]


@lru_cache
def load_placement_bank() -> dict[str, list[dict[str, Any]]]:
    return _load("placement/items.yaml")["banks"]


@lru_cache
def load_gamification_seed() -> dict[str, Any]:
    return _load("seed/gamification.yaml")


def level_index(level: str | None) -> int:
    return CEFR_ORDER.index(level) if level in CEFR_ORDER else 0
