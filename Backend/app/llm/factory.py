from functools import lru_cache

from app.core.config import get_settings
from app.llm.base import LLMClient


@lru_cache
def get_llm() -> LLMClient:
    s = get_settings()
    if s.llm_provider == "gemini":
        from app.llm.gemini import GeminiProvider

        return GeminiProvider(s)
    if s.llm_provider == "openai_compat":
        from app.llm.openai_compat import OpenAICompatProvider

        return OpenAICompatProvider(s)
    from app.llm.mock import MockProvider

    return MockProvider(s)
