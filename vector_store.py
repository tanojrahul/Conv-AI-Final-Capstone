import logging
import os
from typing import List, Dict, Any
from langchain_core.documents import Document
from langchain_community.vectorstores import FAISS
from langchain_openai import OpenAIEmbeddings

logger = logging.getLogger(__name__)


class FinancialVectorStore:
    """This class handles the creation, storage, and retrieval of vector embeddings for
    Financial documents.

    IMPORTANT:
    - Empty queries (null or whitespace-only) must be rejected with an empty result list
    - Queries shorter than 10 characters must be rejected with an empty result list
    """

    def __init__(self):
        """Initialize the vector store with OpenAI embeddings."""
        self.embeddings = OpenAIEmbeddings()
        self.vector_store = None

    def create_vector_store(self, documents: List[Document]) -> None:
        """Create FAISS vector store from documents."""
        if not documents:
            raise ValueError("Documents list cannot be empty.")
        self.vector_store = FAISS.from_documents(documents, self.embeddings)

    def similarity_search(self, query: str, k: int = 5) -> List[Document]:
        """Query the vector store for similar financial documents.
        Raise a ValueError with the error message "Vector store is not initialized" if the vector
        store is not initialized.

        IMPORTANT:
        - Empty queries (null or whitespace-only) MUST return an empty list
        - When the query is null or whitespace-only, log a warning using logger.warning instead of raising
          an exception

        Args:
            query (str): Query text to find similar documents
            k (int): Number of similar documents to return per collection

        Returns:
            List[Document]: List of similar Langchain Documents retrieved
        """
        if self.vector_store is None:
            raise ValueError("Vector store is not initialized")

        if query is None or not isinstance(query, str) or not query.strip():
            logger.warning("Received empty or whitespace-only query.")
            return []

        if len(query.strip()) < 10:
            logger.warning("Received query shorter than 10 characters.")
            return []

        return self.vector_store.similarity_search(query, k=k)

    def save_local(self, path: str) -> None:
        """Save vector store locally for loading it later on."""
        if self.vector_store is None:
            raise ValueError("Vector store is not initialized")
        os.makedirs(path, exist_ok=True)
        self.vector_store.save_local(path)

    @classmethod
    def load_local(cls, directory: str) -> "FinancialVectorStore":
        """Load a vector store from local storage.

        Args:
            directory (str): Directory path containing the vector store

        Returns:
            FinancialVectorStore: Loaded vector store instance
        """
        instance = cls()
        instance.vector_store = FAISS.load_local(
            directory,
            instance.embeddings,
            allow_dangerous_deserialization=True,
        )
        return instance
