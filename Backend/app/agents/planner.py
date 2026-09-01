"""Weekly study planning. Uses a CrewAI crew (analyst + planner) when USE_CREWAI=true and crewai is installed,
otherwise a single structured LLM call with the same contract."""

import json
import logging
from typing import Any

from app.content.schemas import StudyPlan
from app.core.config import Settings, get_settings
from app.llm import LLMError, get_llm

log = logging.getLogger(__name__)

PLAN_PROMPT = """Create a 7-day study plan for a {native}-speaking learner of {target}.
Learner profile (JSON): {profile}
Rules: 10-30 minutes per day, alternate skills, prioritise weak skills and due reviews, keep it motivating.
Write the summary and tips in {native}. Activities must be chosen from: lesson, flashcards, quiz, reading, writing, listening, review, daily_game."""


def _crewai_llm(s: Settings):
    from crewai import LLM

    model = s.model_for("generate")
    if s.llm_provider == "gemini":
        return LLM(model=f"gemini/{model}", api_key=s.gemini_api_key, temperature=0.4)
    return LLM(model=f"openai/{model}", base_url=s.openai_compat_base_url, api_key=s.openai_compat_api_key, temperature=0.4)


def _crew_plan(prompt: str, s: Settings) -> StudyPlan:
    from crewai import Agent, Crew, Process, Task

    llm = _crewai_llm(s)
    analyst = Agent(role="Learning Analyst", goal="Diagnose the learner's strengths, weaknesses and habits from their data.", backstory="A data-driven language-learning coach.", llm=llm, verbose=False)
    planner = Agent(role="Curriculum Planner", goal="Turn the diagnosis into a realistic weekly plan.", backstory="An experienced Telugu/English teacher for rural learners.", llm=llm, verbose=False)
    diagnose = Task(description=f"Analyse this learner and list the 3 most important focus areas.\n{prompt}", expected_output="A short bullet list of focus areas with reasons.", agent=analyst)
    plan = Task(description=f"Using the analysis, produce the plan.\n{prompt}", expected_output="A JSON study plan.", agent=planner, context=[diagnose], output_pydantic=StudyPlan)
    out = Crew(agents=[analyst, planner], tasks=[diagnose, plan], process=Process.sequential, verbose=False).kickoff()
    if getattr(out, "pydantic", None):
        return out.pydantic
    return StudyPlan.model_validate_json(out.raw)


def weekly_plan(profile: dict[str, Any], native: str, target: str) -> StudyPlan:
    from app.content.prompts import LANG_NAME

    s = get_settings()
    prompt = PLAN_PROMPT.format(native=LANG_NAME[native], target=LANG_NAME[target], profile=json.dumps(profile, ensure_ascii=False))
    if s.use_crewai and s.llm_provider != "mock":
        try:
            return _crew_plan(prompt, s)
        except ImportError:
            log.warning("USE_CREWAI=true but crewai is not installed (pip install -r requirements-crew.txt)")
        except Exception as e:  # noqa: BLE001
            log.warning("crew planning failed, falling back to single LLM call: %s", e)
    hints = {"native": native, "weak_skills": profile.get("weak_skills")}
    try:
        return get_llm().structured(prompt, StudyPlan, task="generate", temperature=0.4, hints=hints)
    except LLMError:
        from app.llm.mock import MockProvider

        return MockProvider(s).structured(prompt, StudyPlan, hints=hints)
