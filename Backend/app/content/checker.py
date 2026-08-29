"""Deterministic rule checker: enforces the authored rulebook so generated content can't silently break language rules."""

import re
from typing import Any

from app.knowledge.loader import load_cefr, load_rulebook

TELUGU = re.compile(r"[\u0C00-\u0C7F]")
_SENT_SPLIT = re.compile(r"(?<=[.!?])\s+")
_UNSAFE = re.compile(r"\b(kill yourself|suicide|porn|nude|terrorist|bomb making)\b", re.I)


def lint_text(text: str, lang: str) -> list[dict[str, str]]:
    found: list[dict[str, str]] = []
    if lang != "en" or not text:
        return found
    for lint in load_rulebook(lang).lints:
        flags = 0 if lint.case_sensitive else re.IGNORECASE
        for m in re.finditer(lint.pattern, text, flags):
            tail = text[m.start() : m.start() + 24].lower()
            if any(tail.startswith(e) for e in lint.exceptions):
                continue
            found.append({"rule_id": lint.rule_id, "message": lint.message, "match": m.group(0)})
    return found


def _fields(kind: str, p: dict[str, Any]) -> tuple[list[str], list[str]]:
    """Return (target-language strings, native-language strings) that must be single-language."""
    tgt: list[str] = []
    nat: list[str] = []
    if kind == "lesson":
        for e in p.get("examples", []):
            tgt.append(e.get("target", ""))
            nat.append(e.get("native", ""))
        for v in p.get("vocabulary", []):
            tgt.append(v.get("term", ""))
            nat.append(v.get("translation", ""))
    elif kind == "flashcards":
        for c in p.get("cards", []):
            tgt.append(c.get("front", ""))
            nat.append(c.get("back", ""))
    elif kind == "reading":
        tgt.append(p.get("passage", ""))
        nat.append(p.get("passage_translation", ""))
    elif kind == "listening":
        tgt.append(p.get("script", ""))
        nat.append(p.get("script_translation", ""))
    elif kind == "writing":
        tgt.append(p.get("sample_answer", ""))
    elif kind == "cheatsheet":
        for s in p.get("sections", []):
            for it in s.get("items", []):
                tgt.append(it.get("target", ""))
                nat.append(it.get("native", ""))
    return [t for t in tgt if t], [n for n in nat if n]


def _questions(kind: str, p: dict[str, Any]) -> list[dict[str, Any]]:
    return p.get("questions", []) if kind in {"quiz", "reading", "listening"} else []


def check_content(kind: str, payload: dict[str, Any], *, target: str, native: str, level: str) -> list[str]:
    issues: list[str] = []
    tgt, nat = _fields(kind, payload)

    for s in tgt:
        if target == "te" and not TELUGU.search(s):
            issues.append(f"script: target text should be Telugu script: “{s[:60]}”")
        if target == "en" and TELUGU.search(s):
            issues.append(f"script: target text should be English: “{s[:60]}”")
        for lint in lint_text(s, target):
            issues.append(f"{lint['rule_id']}: {lint['message']} (“{lint['match']}”)")
    for s in nat:
        if native == "te" and not TELUGU.search(s):
            issues.append(f"script: native text should be Telugu script: “{s[:60]}”")
        if native == "en" and TELUGU.search(s):
            issues.append(f"script: native text should be English: “{s[:60]}”")

    for q in _questions(kind, payload):
        opts = q.get("options") or []
        if q.get("type") in {"mcq", "fill_blank", "true_false"}:
            if len(opts) < 2:
                issues.append(f"quiz: question {q.get('id')} needs at least 2 options")
            elif q.get("answer") not in opts:
                issues.append(f"quiz: answer for {q.get('id')} is not among its options")
            if len(set(opts)) != len(opts):
                issues.append(f"quiz: duplicate options in {q.get('id')}")

    if kind == "flashcards":
        fronts = [c.get("front", "").strip().lower() for c in payload.get("cards", [])]
        if len(set(fronts)) != len(fronts):
            issues.append("flashcards: duplicate cards")

    cefr = load_cefr().get(level) or load_cefr()["A1"]
    if kind in {"reading", "listening"}:
        text = payload.get("passage") or payload.get("script") or ""
        lo, hi = cefr["passage_words"]
        n = len(text.split())
        if n > hi * 1.5:
            issues.append(f"level: passage has {n} words; {level} expects about {lo}-{hi}")
        longest = max((len(s.split()) for s in _SENT_SPLIT.split(text) if s), default=0)
        if longest > cefr["max_sentence_words"] * 1.6:
            issues.append(f"level: a sentence has {longest} words; too long for {level}")

    blob = str(payload)
    if _UNSAFE.search(blob):
        issues.append("safety: unsafe content detected")
    return issues
