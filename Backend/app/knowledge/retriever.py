"""Rule retrieval for RAG. In-memory lexical search by default; Chroma (self-hosted) for production."""

import logging
import re
from functools import lru_cache
from typing import Protocol

from app.core.config import get_settings
from app.knowledge.loader import Rule, load_rulebook

log = logging.getLogger(__name__)
_TOKEN = re.compile(r"[\w\u0C00-\u0C7F']+")


def _doc(rule: Rule) -> str:
    ex = " ".join(f"{e['target']} {e['native']}" for e in rule.examples)
    errs = " ".join(f"{e['wrong']} {e['right']}" for e in rule.common_errors)
    return f"{rule.title} {rule.title_native} {rule.summary} {rule.summary_native} {ex} {errs}"


class RuleRetriever(Protocol):
    def search(self, query: str, target_lang: str, k: int = 3) -> list[Rule]: ...


class MemoryRetriever:
    def search(self, query: str, target_lang: str, k: int = 3) -> list[Rule]:
        q = {t.lower() for t in _TOKEN.findall(query)}
        if not q:
            return []
        scored = []
        for rule in load_rulebook(target_lang).rules.values():
            toks = [t.lower() for t in _TOKEN.findall(_doc(rule))]
            score = sum(1 for t in toks if t in q) / (len(toks) ** 0.5 or 1)
            if score > 0:
                scored.append((score, rule))
        scored.sort(key=lambda x: x[0], reverse=True)
        return [r for _, r in scored[:k]]


class ChromaRetriever:
    def __init__(self):
        import chromadb

        from app.llm import get_llm

        s = get_settings()
        self.client = chromadb.HttpClient(host=s.chroma_host, port=s.chroma_port) if s.chroma_host else chromadb.PersistentClient(path=s.chroma_path)
        self.llm = get_llm()
        self._indexed: set[str] = set()

    def _collection(self, lang: str):
        col = self.client.get_or_create_collection(f"rulebook_{lang}", metadata={"hnsw:space": "cosine"})
        if lang not in self._indexed:
            rules = list(load_rulebook(lang).rules.values())
            docs = [_doc(r) for r in rules]
            col.upsert(ids=[r.id for r in rules], documents=docs, embeddings=self.llm.embed(docs), metadatas=[{"cefr": r.cefr} for r in rules])
            self._indexed.add(lang)
        return col

    def search(self, query: str, target_lang: str, k: int = 3) -> list[Rule]:
        res = self._collection(target_lang).query(query_embeddings=self.llm.embed([query]), n_results=k)
        book = load_rulebook(target_lang)
        return book.many((res.get("ids") or [[]])[0])


@lru_cache
def get_retriever() -> RuleRetriever:
    if get_settings().vector_backend == "chroma":
        try:
            return ChromaRetriever()
        except Exception as e:  # noqa: BLE001 — fall back rather than take the API down
            log.warning("Chroma unavailable (%s); using in-memory retriever", e)
    return MemoryRetriever()
