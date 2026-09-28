"""Export learner interaction data for model training — ONLY for users who opted in to `training_data`.

Usage: python -m scripts.export_training_data out.jsonl
"""

import json
import sys

from sqlalchemy import select

from app.db.models import ActivityAttempt, Consent, GeneratedContent, User
from app.db.session import SessionLocal


def main(path: str) -> None:
    n = 0
    with SessionLocal() as db, open(path, "w", encoding="utf-8") as out:
        consenting = select(Consent.user_id).where(Consent.kind == "training_data", Consent.granted.is_(True))
        rows = db.execute(
            select(ActivityAttempt, GeneratedContent, User)
            .join(GeneratedContent, GeneratedContent.id == ActivityAttempt.content_id)
            .join(User, User.id == ActivityAttempt.user_id)
            .where(ActivityAttempt.user_id.in_(consenting))
        ).all()
        for a, c, u in rows:
            # Pseudonymous: no email/name, only the language profile.
            rec = {"pair": u.lang_pair, "level": u.cefr_level, "kind": a.activity_type, "content": c.payload, "answers": a.answers, "score": a.score, "feedback": a.feedback, "judge_score": c.judge_score}
            out.write(json.dumps(rec, ensure_ascii=False, default=str) + "\n")
            n += 1
    print(f"exported {n} records to {path}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "training_export.jsonl")
