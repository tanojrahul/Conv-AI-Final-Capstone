from google import genai
from google.genai import types

from app.core.config import Settings
from app.llm.base import LLMClient, LLMError


class GeminiProvider(LLMClient):
    """Gemini API. Also serves Gemma models (e.g. gemma-3-27b-it) exposed through the same API."""

    name = "gemini"

    def __init__(self, settings: Settings):
        super().__init__(settings)
        if not settings.gemini_api_key:
            raise LLMError("GEMINI_API_KEY is required when LLM_PROVIDER=gemini")
        self.client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=int(settings.llm_timeout_s * 1000)),
        )

    def _complete(self, *, prompt, system, model, temperature, max_tokens, json_mode) -> str:
        # Gemma on the Gemini API rejects system instructions and JSON mime type; fold them into the prompt.
        is_gemma = model.startswith("gemma")
        cfg: dict = {"temperature": temperature, "max_output_tokens": max_tokens}
        contents = prompt
        if system:
            if is_gemma:
                contents = f"{system}\n\n{prompt}"
            else:
                cfg["system_instruction"] = system
        if json_mode and not is_gemma:
            cfg["response_mime_type"] = "application/json"
        resp = self.client.models.generate_content(model=model, contents=contents, config=types.GenerateContentConfig(**cfg))
        if not resp.text:
            raise LLMError(f"gemini returned empty response for model {model}")
        return resp.text

    def embed(self, texts: list[str]) -> list[list[float]]:
        resp = self.client.models.embed_content(model=self.settings.llm_embed_model, contents=texts)
        return [list(e.values or []) for e in resp.embeddings or []]
