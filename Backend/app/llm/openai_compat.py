from openai import OpenAI

from app.core.config import Settings
from app.llm.base import LLMClient, LLMError


class OpenAICompatProvider(LLMClient):
    """Any OpenAI-compatible server: self-hosted vLLM, TGI, Ollama, LM Studio, etc."""

    name = "openai_compat"

    def __init__(self, settings: Settings):
        super().__init__(settings)
        self.client = OpenAI(base_url=settings.openai_compat_base_url, api_key=settings.openai_compat_api_key, timeout=settings.llm_timeout_s)

    def _complete(self, *, prompt, system, model, temperature, max_tokens, json_mode) -> str:
        messages = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": prompt}]
        kwargs = {"response_format": {"type": "json_object"}} if json_mode else {}
        resp = self.client.chat.completions.create(model=model, messages=messages, temperature=temperature, max_tokens=max_tokens, **kwargs)
        content = resp.choices[0].message.content if resp.choices else None
        if not content:
            raise LLMError(f"openai_compat returned empty response for model {model}")
        return content

    def embed(self, texts: list[str]) -> list[list[float]]:
        resp = self.client.embeddings.create(model=self.settings.llm_embed_model, input=texts)
        return [d.embedding for d in resp.data]
