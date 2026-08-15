import json
import logging
import re
import time
from abc import ABC, abstractmethod
from typing import Any, TypeVar

from langsmith import traceable
from pydantic import BaseModel, ValidationError

from app.core.config import Settings, Task

log = logging.getLogger(__name__)
T = TypeVar("T", bound=BaseModel)

_FENCE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)


class LLMError(RuntimeError):
    pass


def extract_json(raw: str) -> Any:
    text = _FENCE.sub("", raw.strip())
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start, end = text.find("{"), text.rfind("}")
        if start == -1 or end <= start:
            raise
        # Models sometimes add trailing commas; strip them before giving up.
        candidate = re.sub(r",\s*([}\]])", r"\1", text[start : end + 1])
        return json.loads(candidate)


class LLMClient(ABC):
    """Provider-agnostic interface. Swap Gemini/Gemma <-> vLLM by changing LLM_PROVIDER only."""

    name: str = "base"

    def __init__(self, settings: Settings):
        self.settings = settings

    @abstractmethod
    def _complete(self, *, prompt: str, system: str | None, model: str, temperature: float, max_tokens: int, json_mode: bool) -> str: ...

    @abstractmethod
    def embed(self, texts: list[str]) -> list[list[float]]: ...

    def model_for(self, task: Task) -> str:
        return self.settings.model_for(task)

    @traceable(run_type="llm", name="llm.complete")
    def complete(self, prompt: str, *, task: Task = "generate", system: str | None = None, temperature: float = 0.7, max_tokens: int = 2048) -> str:
        return self._timed(prompt=prompt, system=system, model=self.model_for(task), temperature=temperature, max_tokens=max_tokens, json_mode=False)

    @traceable(run_type="chain", name="llm.structured")
    def structured(
        self,
        prompt: str,
        schema: type[T],
        *,
        task: Task = "generate",
        system: str | None = None,
        temperature: float = 0.6,
        max_tokens: int = 4096,
        retries: int = 2,
        hints: dict[str, Any] | None = None,
    ) -> T:
        """Return a validated `schema` instance. `hints` is opaque metadata (tracing + offline mock provider)."""
        schema_json = json.dumps(schema.model_json_schema(), ensure_ascii=False)
        base = f"{prompt}\n\nRespond with ONLY a JSON object that validates against this JSON Schema:\n{schema_json}"
        attempt_prompt, last_err = base, None
        for _ in range(retries + 1):
            raw = self._timed(prompt=attempt_prompt, system=system, model=self.model_for(task), temperature=temperature, max_tokens=max_tokens, json_mode=True)
            try:
                return schema.model_validate(extract_json(raw))
            except (ValueError, ValidationError) as e:
                last_err = e
                attempt_prompt = f"{base}\n\nYour previous answer was invalid: {str(e)[:600]}\nReturn corrected JSON only."
        raise LLMError(f"{self.name}: could not produce valid {schema.__name__}: {last_err}")

    def _timed(self, **kw: Any) -> str:
        t0 = time.perf_counter()
        try:
            return self._complete(**kw)
        except LLMError:
            raise
        except Exception as e:  # noqa: BLE001 — normalise provider SDK errors
            raise LLMError(f"{self.name} call failed: {e}") from e
        finally:
            log.info("llm provider=%s model=%s ms=%.0f", self.name, kw["model"], (time.perf_counter() - t0) * 1000)
