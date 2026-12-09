from typing import Dict, List
from .vector_store import FinancialVectorStore
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_openai import ChatOpenAI


class FinancialRAGChain:
    """
    A RAG (Retrieval Augmented Generation) chain for financial analysis.

    Important Implementation Requirements:
    1. Query Validation:
       - Empty queries MUST be rejected with the error message: "Query cannot be empty" raising a ValueError
       - Queries shorter than 10 characters MUST be rejected with the error message:
         "Query too short. Please provide more details." raising a ValueError

    2. The implementation should:
       - Validate queries before processing
       - Handle both empty strings and whitespace-only strings
       - Apply validation to both query() and get_relevant_documents() methods
    """

    def __init__(self, vector_store: FinancialVectorStore):
        """Initialize RAG chain with vector store.
        Call the _create_chain function to initialize the rag chain
        """
        self.vector_store = vector_store
        self.llm = ChatOpenAI(model="gpt-4o", temperature=0)
        self.chain = self._create_chain()

    def _validate_query(self, query: str) -> str:
        """Validate that query is non-empty and at least 10 characters long."""
        if query is None or not isinstance(query, str) or not query.strip():
            raise ValueError("Query cannot be empty")
        cleaned = query.strip()
        if len(cleaned) < 10:
            raise ValueError("Query too short. Please provide more details.")
        return cleaned

    @staticmethod
    def _format_docs(docs) -> str:
        """Format retrieved documents with metadata for accurate synthesis."""
        if not docs:
            return "No relevant financial reports found."
        formatted = []
        for idx, doc in enumerate(docs, start=1):
            meta = doc.metadata or {}
            header = (
                f"[Report {idx}] Title: {meta.get('title', 'N/A')} | "
                f"Date: {meta.get('publication_date', 'N/A')} | "
                f"Category: {meta.get('category', 'N/A')} | "
                f"Author: {meta.get('author', 'N/A')}"
            )
            formatted.append(f"{header}\n{doc.page_content}")
        return "\n\n---\n\n".join(formatted)

    def _create_chain(self):
        """Create the RAG chain for financial analysis."""
        prompt = ChatPromptTemplate.from_messages(
            [
                (
                    "system",
                    "You are FinSightAI, an expert financial analyst assistant. "
                    "Answer the user's question accurately, concisely, and objectively using ONLY "
                    "the provided financial reports and key statistics. "
                    "Always cite report titles, publication dates, and exact figures when available. "
                    "Pay close attention to publication dates if the user asks for recent or latest trends. "
                    "If the context does not contain enough information to answer the question, "
                    "clearly state that the available reports do not cover it.",
                ),
                (
                    "human",
                    "Context:\n{context}\n\nQuestion: {question}",
                ),
            ]
        )

        def retrieve_context(question: str) -> str:
            docs = self.vector_store.similarity_search(question, k=5)
            return self._format_docs(docs)

        chain = (
            {
                "context": retrieve_context,
                "question": RunnablePassthrough(),
            }
            | prompt
            | self.llm
            | StrOutputParser()
        )
        return chain

    async def query(self, question: str) -> str:
        """Query the RAG chain with a financial question."""
        validated_question = self._validate_query(question)
        return await self.chain.ainvoke(validated_question)

    def get_relevant_documents(self, query: str, k: int = 5) -> List[Dict]:
        """Get relevant financial documents with metadata."""
        validated_query = self._validate_query(query)
        docs = self.vector_store.similarity_search(validated_query, k=k)
        return [
            {
                "content": doc.page_content,
                "metadata": doc.metadata,
            }
            for doc in docs
        ]
    