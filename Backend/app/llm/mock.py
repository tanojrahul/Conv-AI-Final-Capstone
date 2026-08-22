"""Deterministic offline provider. Builds schema-valid content from the authored rulebook + vocab bank so the
whole product works with no API key (local dev, CI, demos, low-connectivity fallback)."""

import hashlib
import math
import random
import re
from typing import Any, TypeVar

from pydantic import BaseModel

from app.knowledge.loader import load_rulebook, load_vocab
from app.llm.base import LLMClient

T = TypeVar("T", bound=BaseModel)

_BLOCKLIST = {"idiot", "stupid", "fuck", "shit", "bastard", "dengey", "lanja", "kojja"}


def _seed(*parts: Any) -> random.Random:
    h = hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()
    return random.Random(int(h[:12], 16))


def _tx(native: str, en: str, te: str) -> str:
    return te if native == "te" else en


class MockProvider(LLMClient):
    name = "mock"

    def _complete(self, *, prompt, system, model, temperature, max_tokens, json_mode) -> str:
        return "{}" if json_mode else "(offline mock) " + prompt[:200]

    def embed(self, texts: list[str]) -> list[list[float]]:
        out = []
        for t in texts:
            vec = [0.0] * 256
            for tok in re.findall(r"\w+", t.lower()):
                vec[int(hashlib.md5(tok.encode()).hexdigest(), 16) % 256] += 1.0
            norm = math.sqrt(sum(v * v for v in vec)) or 1.0
            out.append([v / norm for v in vec])
        return out

    def structured(self, prompt: str, schema: type[T], *, hints: dict[str, Any] | None = None, **_: Any) -> T:
        h = hints or {}
        builder = getattr(self, f"_build_{schema.__name__}", None)
        if builder is None:
            raise NotImplementedError(f"mock provider has no builder for {schema.__name__}")
        return schema.model_validate(builder(h))

    # ---------- helpers ----------
    def _ctx(self, h: dict[str, Any]):
        target, native = h.get("target", "en"), h.get("native", "te")
        book = load_rulebook(target)
        rules = book.many(h.get("rules", [])) or list(book.rules.values())[:1]
        rng = _seed(h.get("seed", ""), h.get("kind", ""), *h.get("rules", []))
        vocab_bank = load_vocab()
        vocab = [v.oriented(target) for th in h.get("themes", []) for v in vocab_bank.get(th, ())]
        if len(vocab) < 6:
            vocab += [v.oriented(target) for v in vocab_bank["greetings"]]
        bank_by_term = {v.oriented(target)["term"]: v.oriented(target) for rows in vocab_bank.values() for v in rows}
        due = [bank_by_term[w["term"]] for w in h.get("due_words", []) if w.get("term") in bank_by_term]
        rng.shuffle(vocab)
        vocab = due[:4] + [v for v in vocab if v["term"] not in {d["term"] for d in due}]
        return target, native, rules, vocab, rng

    @staticmethod
    def _distractors(pool: list[str], answer: str, rng: random.Random, n: int = 3) -> list[str]:
        cands = list(dict.fromkeys(p for p in pool if p and p != answer))
        rng.shuffle(cands)
        opts = cands[:n] + [answer]
        rng.shuffle(opts)
        return opts

    def _vocab_questions(self, vocab, native, rng, n: int) -> list[dict[str, Any]]:
        pool = [v["translation"] for v in vocab]
        qs = []
        for i, v in enumerate(vocab[:n]):
            qs.append({
                "id": f"v{i}",
                "type": "mcq",
                "prompt": _tx(native, f"What does “{v['term']}” mean?", f"“{v['term']}” అంటే అర్థం ఏమిటి?"),
                "options": self._distractors(pool, v["translation"], rng),
                "answer": v["translation"],
                "explanation": v.get("example", ""),
                "skill": "vocabulary",
            })
        return qs

    def _rule_questions(self, rules, target, native, rng) -> list[dict[str, Any]]:
        qs: list[dict[str, Any]] = []
        all_examples = [e for r in rules for e in r.examples]
        word_pool = [w.strip(".,?!") for e in all_examples for w in e["target"].split()]
        wrong_pool = [e["wrong"] for r in load_rulebook(target).rules.values() for e in r.common_errors]
        for r in rules:
            for j, err in enumerate(r.common_errors[:2]):
                right = err["right"].split(" / ")[0]
                others = [w for w in wrong_pool if w != err["wrong"]]
                rng.shuffle(others)
                opts = [err["wrong"], *others[:2], right]
                rng.shuffle(opts)
                qs.append({
                    "id": f"{r.id}-e{j}",
                    "type": "mcq",
                    "prompt": _tx(native, "Which sentence is correct?", "ఏ వాక్యం సరైనది?"),
                    "options": opts,
                    "answer": right,
                    "explanation": err["why"],
                    "skill": "grammar",
                })
            for j, ex in enumerate(r.examples[:2]):
                words = ex["target"].rstrip(".?!").split()
                if len(words) < 2:
                    continue
                idx = 1 if target == "en" else len(words) - 1
                answer = words[idx].strip(",")
                blanked = " ".join("___" if k == idx else w for k, w in enumerate(words)) + ex["target"][-1]
                qs.append({
                    "id": f"{r.id}-f{j}",
                    "type": "fill_blank",
                    "prompt": f"{blanked}  ({ex['native']})",
                    "options": self._distractors(word_pool, answer, rng),
                    "answer": answer,
                    "explanation": r.summary_native,
                    "skill": "grammar",
                })
            if r.examples:
                ex = r.examples[-1]
                qs.append({
                    "id": f"{r.id}-t",
                    "type": "translate",
                    "prompt": _tx(native, f"Translate: {ex['native']}", f"అనువదించండి: {ex['native']}"),
                    "options": [],
                    "answer": ex["target"],
                    "explanation": r.summary_native,
                    "skill": "writing",
                })
        return qs

    # ---------- content builders ----------
    def _build_LessonContent(self, h):
        target, native, rules, vocab, _ = self._ctx(h)
        r0 = rules[0]
        return {
            "title": h.get("title") or r0.title,
            "objective": _tx(native, f"Learn to use: {r0.title}", f"ఈ పాఠంలో మీరు నేర్చుకునేది: {r0.title_native}"),
            "explanation": "\n\n".join(r.summary_native for r in rules)
            + "\n\n"
            + _tx(native, "Read each example aloud, then try the practice activities.", "ప్రతి ఉదాహరణను గట్టిగా చదవండి, తర్వాత అభ్యాసాలు ప్రయత్నించండి."),
            "key_points": [f"{r.title_native} — {r.examples[0]['target']}" if r.examples else r.title_native for r in rules] + [_tx(native, "Practise a little every day.", "ప్రతిరోజూ కొంచెం సాధన చేయండి.")],
            "examples": [dict(e) for r in rules for e in r.examples][:8],
            "vocabulary": [{k: v[k] for k in ("term", "translation", "transliteration", "pos", "example")} for v in vocab[:8]],
            "common_mistakes": [dict(e) for r in rules for e in r.common_errors][:4],
        }

    def _build_FlashcardDeck(self, h):
        _, native, _, vocab, _ = self._ctx(h)
        return {
            "title": h.get("title") or _tx(native, "Flashcards", "ఫ్లాష్ కార్డులు"),
            "cards": [{"front": v["term"], "back": v["translation"], "transliteration": v.get("transliteration", ""), "example": v.get("example", "")} for v in vocab[:12]],
        }

    def _build_Quiz(self, h):
        target, native, rules, vocab, rng = self._ctx(h)
        qs = self._rule_questions(rules, target, native, rng) + self._vocab_questions(vocab, native, rng, 4)
        rng.shuffle(qs)
        return {"title": h.get("title") or _tx(native, "Quick Quiz", "చిన్న క్విజ్"), "questions": qs[:10]}

    def _comprehension(self, sentences, others, native, rng):
        qs = []
        for i, s in enumerate(sentences[:2]):
            qs.append({"id": f"tf{i}", "type": "true_false", "prompt": _tx(native, f"True or false: “{s}”", f"నిజమా అబద్ధమా: “{s}”"), "options": ["True", "False"], "answer": "True", "skill": "reading"})
        for i, s in enumerate(others[:2]):
            qs.append({"id": f"tf{i + 2}", "type": "true_false", "prompt": _tx(native, f"True or false: “{s}”", f"నిజమా అబద్ధమా: “{s}”"), "options": ["True", "False"], "answer": "False", "skill": "reading"})
        rng.shuffle(qs)
        return qs

    def _build_ReadingActivity(self, h):
        _, native, _, vocab, rng = self._ctx(h)
        chosen, rest = vocab[:6], vocab[6:]
        return {
            "title": h.get("title") or _tx(native, "Reading Practice", "చదువు సాధన"),
            "passage": " ".join(v["example"] for v in chosen),
            "passage_translation": " ".join(v["example_native"] for v in chosen),
            "glossary": [{k: v[k] for k in ("term", "translation", "transliteration", "pos")} for v in chosen],
            "questions": self._comprehension([v["example"] for v in chosen], [v["example"] for v in rest], native, rng)
            + self._vocab_questions(chosen, native, rng, 2),
        }

    def _build_ListeningActivity(self, h):
        _, native, _, vocab, rng = self._ctx(h)
        chosen, rest = vocab[:4], vocab[4:]
        lines = [f"{'A' if i % 2 == 0 else 'B'}: {v['example']}" for i, v in enumerate(chosen)]
        return {
            "title": h.get("title") or _tx(native, "Listen & Answer", "విని జవాబివ్వండి"),
            "script": "\n".join(lines),
            "script_translation": "\n".join(v["example_native"] for v in chosen),
            "questions": self._comprehension([v["example"] for v in chosen], [v["example"] for v in rest], native, rng),
        }

    def _build_WritingActivity(self, h):
        target, native, rules, vocab, _ = self._ctx(h)
        words = [v["term"] for v in vocab[:4]]
        topic = (h.get("themes") or ["daily life"])[0].replace("_", " ")
        return {
            "title": h.get("title") or _tx(native, "Writing Practice", "రాత సాధన"),
            "prompt": (
                f"Write 3–4 sentences about {topic}. Use these words: {', '.join(words)}."
                if target == "en"
                else f"{topic} గురించి 3–4 వాక్యాలు రాయండి. ఈ పదాలు వాడండి: {', '.join(words)}."
            ),
            "prompt_native": _tx(native, f"Write 3–4 sentences about {topic} using the words given.", f"ఇచ్చిన పదాలతో {topic} గురించి 3–4 వాక్యాలు రాయండి."),
            "hints": [r.summary_native for r in rules][:3],
            "target_words": words,
            "min_words": 15,
            "sample_answer": " ".join(v["example"] for v in vocab[:4]),
        }

    def _build_Cheatsheet(self, h):
        _, native, rules, vocab, _ = self._ctx(h)
        sections = [{"heading": r.title, "items": [{"target": e["target"], "native": e["native"], "note": ""} for e in r.examples]} for r in rules]
        sections.append({"heading": _tx(native, "Key words", "ముఖ్య పదాలు"), "items": [{"target": v["term"], "native": v["translation"], "note": v.get("transliteration", "")} for v in vocab[:10]]})
        return {"title": h.get("title") or "Cheatsheet", "sections": sections}

    # ---------- evaluation / tutoring ----------
    def _build_JudgeVerdict(self, h):
        rng = _seed(h.get("content_hash", ""))
        base = 0.84 + rng.random() * 0.12
        return {"scores": {k: round(min(1.0, base + rng.uniform(-0.04, 0.04)), 3) for k in ("correctness", "level_fit", "naturalness", "pedagogy", "cultural_fit", "safety")}, "issues": [], "suggestions": []}

    def _build_WritingFeedback(self, h):
        from app.content.checker import lint_text

        text: str = h.get("text", "").strip()
        target, native = h.get("target", "en"), h.get("native", "te")
        words = re.findall(r"[\w'’]+", text)
        tw = [w.lower() for w in h.get("target_words", [])]
        used = sum(1 for w in tw if w in text.lower())
        issues = lint_text(text, target) if target == "en" else []
        corrected = re.sub(r"\bi\b", "I", text) if target == "en" else text
        if corrected and corrected[0].islower():
            corrected = corrected[0].upper() + corrected[1:]
        if corrected and corrected[-1] not in ".!?।":
            corrected += "."
        length_score = min(1.0, len(words) / max(1, h.get("min_words", 15)))
        usage = used / len(tw) if tw else 1.0
        score = max(0.0, round(0.55 * length_score + 0.35 * usage + 0.1 - 0.08 * len(issues), 2))
        return {
            "score": min(score, 1.0),
            "corrected_text": corrected,
            "errors": [{"original": i["match"], "correction": "", "rule": i["rule_id"], "explanation": i["message"]} for i in issues],
            "strengths": [_tx(native, f"You used {used} of {len(tw)} target words.", f"మీరు {len(tw)} పదాలలో {used} వాడారు.")] if tw else [],
            "encouragement": _tx(native, "Good effort! Keep writing a little every day.", "చాలా బాగుంది! ప్రతిరోజూ కొంచెం రాస్తూ ఉండండి."),
        }

    def _build_TutorReply(self, h):
        from app.knowledge.retriever import get_retriever

        target, native = h.get("target", "en"), h.get("native", "te")
        rules = get_retriever().search(h.get("question", ""), target, k=2)
        if not rules:
            return {"answer": _tx(native, "Could you share an example sentence? I'll explain.", "ఒక ఉదాహరణ వాక్యం ఇవ్వగలరా? వివరిస్తాను."), "examples": [], "related_rule_ids": []}
        r = rules[0]
        return {
            "answer": f"{r.title_native if native == 'te' else r.title}\n\n{r.summary_native}",
            "examples": [dict(e) for e in r.examples[:3]],
            "related_rule_ids": [x.id for x in rules],
        }

    def _build_ModerationResult(self, h):
        text = h.get("text", "").lower()
        bad = next((w for w in _BLOCKLIST if re.search(rf"\b{re.escape(w)}\b", text)), None)
        return {"allowed": bad is None, "reason": "abusive language" if bad else ""}

    def _build_StudyPlan(self, h):
        native = h.get("native", "te")
        weak = h.get("weak_skills") or ["vocabulary", "grammar"]
        days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        acts = ["flashcards", "quiz", "reading", "writing", "listening"]
        return {
            "summary": _tx(native, f"Focus this week on {', '.join(weak)}.", f"ఈ వారం {', '.join(weak)} మీద దృష్టి పెట్టండి."),
            "days": [{"day": d, "focus": weak[i % len(weak)], "activities": [acts[i % 5], acts[(i + 2) % 5]], "minutes": 15 if i < 5 else 25} for i, d in enumerate(days)],
            "tips": [_tx(native, "Review due flashcards first.", "ముందు రివ్యూ కార్డులు చూడండి.")],
        }
