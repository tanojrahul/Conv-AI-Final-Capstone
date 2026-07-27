from sqlalchemy.orm import Session

from app.content.schemas import ACTIVITY_SKILL
from app.db.models import Badge, ChatChannel, Milestone
from app.db.session import Base, SessionLocal, engine
from app.knowledge.loader import load_curriculum, load_gamification_seed


def seed(db: Session) -> None:
    for pair, items in load_curriculum().items():
        for order, m in enumerate(items, start=1):
            row = db.get(Milestone, m["id"]) or Milestone(id=m["id"])
            row.lang_pair, row.order, row.unit, row.cefr_level = pair, order, m["unit"], m["cefr"]
            row.title, row.title_native, row.description, row.icon = m["title"], m["title_native"], m["description"], m.get("icon", "book")
            row.grammar_rule_ids, row.vocab_themes, row.activity_types = m["rules"], m["themes"], m["activities"]
            row.skills = sorted({ACTIVITY_SKILL[a] for a in m["activities"]})
            db.merge(row)
    g = load_gamification_seed()
    for b in g["badges"]:
        db.merge(Badge(**b))
    for c in g["channels"]:
        db.merge(ChatChannel(**c))
    db.commit()


def init_db() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
