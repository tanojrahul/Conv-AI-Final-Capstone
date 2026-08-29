"""LangGraph pipeline: retrieve rules -> generate -> deterministic rule check -> LLM judge -> (regenerate | accept)."""

import hashlib
import json
import logging
from dataclasses import dataclass, field
from typing import Any, TypedDict

from langgraph.graph import END, START, StateGraph

from app.content import prompts as P
from app.content.checker import check_content
from app.content.schemas import KIND_SCHEMA, JudgeVerdict
from app.core.config import get_settings
from app.knowledge.loader import load_cefr, load_rulebook
from app.knowledge.retriever import get_retriever
from app.llm import LLMClient, LLMError, get_llm

log = logging.getLogger(__name__)


@dataclass
class GenContext:
    kind: str
    native: str
    target: str
    level: str
    milestone_title: str
    milestone_level: str
    rule_ids: list[str]
    themes: list[str]
    difficulty: int = 2
    due_words: list[dict[str, str]] = field(default_factory=list)
    weak_skills: list[str] = field(default_factory=list)
    interests: list[str] = field(default_factory=list)
    seed: str = ""


class GenState(TypedDict, total=False):
    ctx: GenContext
    rules_text: str
    draft: dict[str, Any] | None
    issues: list[str]
    judge_feedback: list[str]
    verdict: dict[str, Any] | None
    score: float
    attempts: int
    error: str | None


@dataclass
class GenerationResult:
    payload: dict[str, Any]
    status: str
    score: float
    verdict: dict[str, Any]
    issues: list[str]
    attempts: int
    model: str

    @property
    def content_hash(self) -> str:
        return content_hash(self.payload)


def content_hash(payload: dict[str, Any]) -> str:
    return hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def _hints(ctx: GenContext) -> dict[str, Any]:
    return {
        "kind": ctx.kind,
        "native": ctx.native,
        "target": ctx.target,
        "level": ctx.level,
        "rules": ctx.rule_ids,
        "themes": ctx.themes,
        "due_words": ctx.due_words,
        "title": ctx.milestone_title,
        "seed": ctx.seed,
    }


def build_graph(llm: LLMClient):
    settings = get_settings()

    def retrieve(state: GenState) -> GenState:
        ctx = state["ctx"]
        book = load_rulebook(ctx.target)
        rules = book.many(ctx.rule_ids)
        extra = get_retriever().search(f"{ctx.milestone_title} {' '.join(ctx.themes)}", ctx.target, k=2)
        seen = {r.id for r in rules}
        rules += [r for r in extra if r.id not in seen][:1]
        return {"rules_text": "\n".join(r.as_prompt() for r in rules), "attempts": 0, "issues": [], "judge_feedback": []}

    def generate(state: GenState) -> GenState:
        ctx = state["ctx"]
        cefr = load_cefr().get(ctx.level) or load_cefr()["A1"]
        native, target = P.LANG_NAME[ctx.native], P.LANG_NAME[ctx.target]
        fixes = state.get("issues", []) + state.get("judge_feedback", [])
        prompt = P.GENERATE_TEMPLATE.format(
            kind=ctx.kind,
            title=ctx.milestone_title,
            milestone_level=ctx.milestone_level,
            kind_guide=P.KIND_GUIDE[ctx.kind].format(native=native),
            native=native,
            target=target,
            level=ctx.level,
            can_do=cefr["can_do"],
            difficulty=ctx.difficulty,
            weak_skills=", ".join(ctx.weak_skills) or "none yet",
            interests=", ".join(ctx.interests) or "general",
            max_sentence_words=cefr["max_sentence_words"],
            passage_lo=cefr["passage_words"][0],
            passage_hi=cefr["passage_words"][1],
            difficulty_hint=cefr["difficulty_hint"],
            rules=state["rules_text"],
            themes=", ".join(ctx.themes),
            due_words=", ".join(f"{w['term']} = {w['translation']}" for w in ctx.due_words) or "none",
            feedback=("PREVIOUS ATTEMPT HAD THESE PROBLEMS — FIX ALL OF THEM:\n- " + "\n- ".join(fixes[:10])) if fixes else "",
        )
        system = P.GENERATOR_SYSTEM.format(native=native, target=target, native_script="Telugu script" if ctx.native == "te" else "Latin script")
        attempts = state.get("attempts", 0) + 1
        try:
            draft = llm.structured(prompt, KIND_SCHEMA[ctx.kind], task="generate", system=system, temperature=0.7, hints={**_hints(ctx), "attempt": attempts})
            return {"draft": draft.model_dump(), "attempts": attempts, "error": None}
        except LLMError as e:
            log.warning("generation failed (attempt %s): %s", attempts, e)
            return {"draft": None, "attempts": attempts, "error": str(e)}

    def check(state: GenState) -> GenState:
        ctx = state["ctx"]
        if state.get("draft") is None:
            return {"issues": []}
        return {"issues": check_content(ctx.kind, state["draft"], target=ctx.target, native=ctx.native, level=ctx.level)}

    def judge(state: GenState) -> GenState:
        ctx = state["ctx"]
        draft = state["draft"] or {}
        prompt = P.JUDGE_TEMPLATE.format(
            kind=ctx.kind,
            native=P.LANG_NAME[ctx.native],
            target=P.LANG_NAME[ctx.target],
            level=ctx.level,
            rules=state["rules_text"],
            issues="; ".join(state.get("issues", [])) or "none",
            payload=json.dumps(draft, ensure_ascii=False)[:12000],
        )
        try:
            v = llm.structured(prompt, JudgeVerdict, task="judge", system=P.JUDGE_SYSTEM, temperature=0.0, hints={"content_hash": content_hash(draft)})
        except LLMError as e:
            return {"verdict": {"error": str(e)}, "score": 0.0, "judge_feedback": []}
        return {"verdict": {**v.model_dump(), "overall": v.overall}, "score": v.overall, "judge_feedback": v.issues + v.suggestions}

    def after_generate(state: GenState) -> str:
        if state.get("draft") is None:
            return "generate" if state["attempts"] < settings.max_generation_attempts else END
        return "check"

    def after_check(state: GenState) -> str:
        if state.get("issues") and state["attempts"] < settings.max_generation_attempts:
            return "generate"
        return "judge"

    def after_judge(state: GenState) -> str:
        if approved(state) or state["attempts"] >= settings.max_generation_attempts:
            return END
        return "generate"

    g = StateGraph(GenState)
    g.add_node("retrieve", retrieve)
    g.add_node("generate", generate)
    g.add_node("check", check)
    g.add_node("judge", judge)
    g.add_edge(START, "retrieve")
    g.add_edge("retrieve", "generate")
    g.add_conditional_edges("generate", after_generate, ["check", "generate", END])
    g.add_conditional_edges("check", after_check, ["generate", "judge"])
    g.add_conditional_edges("judge", after_judge, ["generate", END])
    return g.compile()


def approved(state: GenState) -> bool:
    return bool(state.get("draft")) and not state.get("issues") and state.get("score", 0.0) >= get_settings().judge_threshold


_graphs: dict[int, Any] = {}


def run_generation(ctx: GenContext, llm: LLMClient | None = None) -> GenerationResult:
    llm = llm or get_llm()
    graph = _graphs.setdefault(id(llm), build_graph(llm))
    final: GenState = graph.invoke({"ctx": ctx})
    ok = approved(final)
    return GenerationResult(
        payload=final.get("draft") or {},
        status="approved" if ok else "rejected",
        score=final.get("score", 0.0),
        verdict=final.get("verdict") or {},
        issues=final.get("issues", []) + ([final["error"]] if final.get("error") else []),
        attempts=final.get("attempts", 0),
        model=f"{llm.name}:{llm.model_for('generate')}",
    )
