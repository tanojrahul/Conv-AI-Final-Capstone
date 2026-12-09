import json
import os
from typing import Dict, List
from langchain_core.documents import Document


class FinancialDocumentLoader:
    def __init__(self, data_path: str):
        self.data_path = data_path
        self.reports = []

    def load_reports(self) -> List[Dict]:
        """Load financial reports from data file.
        Raise FileNotFoundError if data_path does not exist
        Raise ValueError if the file is not a valid JSON file
        """
        if not os.path.exists(self.data_path):
            raise FileNotFoundError(f"Data file not found at: {self.data_path}")

        try:
            with open(self.data_path, "r", encoding="utf-8") as f:
                data = json.load(f)
        except json.JSONDecodeError as e:
            raise ValueError(f"Invalid JSON file at {self.data_path}: {e}") from e

        if not isinstance(data, list):
            raise ValueError("Expected JSON file to contain a list of financial reports.")

        self.reports = data
        return self.reports

    def create_documents(self) -> List[Document]:
        """Convert financial reports to LangChain documents.
        Document content and metadata should contain:
        1. title
        2. publication_date
        3. author
        4. category
        5. summary
        6. key_statistics
        7. sentiment_score
        """
        if not self.reports:
            self.load_reports()

        documents: List[Document] = []
        for report in self.reports:
            title = report.get("title", "")
            publication_date = report.get("publication_date", "")
            author = report.get("author", "")
            category = report.get("category", "")
            summary = report.get("summary", "")
            key_statistics = report.get("key_statistics", {})
            sentiment_score = report.get("sentiment_score", 0.0)
            report_id = report.get("reportId", "")

            if isinstance(key_statistics, dict):
                stats_text = ", ".join(f"{k}: {v}" for k, v in key_statistics.items())
            else:
                stats_text = str(key_statistics)

            page_content = (
                f"Title: {title}\n"
                f"Category: {category}\n"
                f"Publication Date: {publication_date}\n"
                f"Author: {author}\n"
                f"Summary: {summary}\n"
                f"Key Statistics: {stats_text}\n"
                f"Sentiment Score: {sentiment_score}"
            )

            metadata = {
                "reportId": report_id,
                "title": title,
                "publication_date": publication_date,
                "author": author,
                "category": category,
                "summary": summary,
                "key_statistics": key_statistics,
                "sentiment_score": sentiment_score,
            }

            documents.append(Document(page_content=page_content, metadata=metadata))

        return documents
