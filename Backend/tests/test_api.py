from app.db.models import GeneratedContent
from app.db.session import SessionLocal
from tests.conftest import register

API = "/api/v1"


def _place(client, h, choose_correct: bool):
    from app.knowledge.loader import load_placement_bank

    bank = {i["id"]: i for i in load_placement_bank()["en"]}
    r = client.post(f"{API}/placement/start", json={"self_assessed_level": "A1"}, headers=h).json()
    sid, item = r["session_id"], r["item"]
    while True:
        choice = bank[item["id"]]["answer"] if choose_correct else "zzz"
        res = client.post(f"{API}/placement/answer", json={"session_id": sid, "item_id": item["id"], "choice": choice}, headers=h).json()
        if res["done"]:
            return res
        item = res["next"]


def test_full_learning_flow(client):
    h = register(client, "ravi@example.com")
    assert client.get(f"{API}/me/consents", headers=h).json()["training_data"]["granted"] is False

    result = _place(client, h, choose_correct=False)
    assert result["level"] == "A1" and result["beginner"]

    cur = client.get(f"{API}/curriculum", headers=h).json()
    first = cur["milestones"][0]
    assert first["status"] == "available" and cur["milestones"][1]["status"] == "locked"

    for kind in first["activity_types"]:
        c = client.get(f"{API}/milestones/{first['id']}/activities/{kind}", headers=h).json()
        p = c["payload"]
        if kind in {"quiz", "reading", "listening"}:
            assert all("answer" not in q for q in p["questions"]), "answer keys must not leak"
            with SessionLocal() as s:
                full = s.get(GeneratedContent, c["id"]).payload
            answers = {q["id"]: q["answer"] for q in full["questions"]}
        elif kind == "flashcards":
            answers = {card["front"]: "good" for card in p["cards"]}
        elif kind == "writing":
            answers = {"text": "I am a student. " + " ".join(p["target_words"]) + " every day with my friend."}
        else:
            answers = {}
        res = client.post(f"{API}/content/{c['id']}/submit", json={"answers": answers, "duration_ms": 30000}, headers=h).json()
        assert res["passed"], (kind, res)

    assert res["milestone_completed"] and res["unlocked_milestone"] == cur["milestones"][1]["id"]
    cur = client.get(f"{API}/curriculum", headers=h).json()
    assert cur["milestones"][0]["status"] == "completed" and cur["milestones"][1]["status"] == "available"

    stats = client.get(f"{API}/me/stats", headers=h).json()
    assert stats["xp"] > 50 and stats["streak"] == 1 and stats["words_learned"] > 0
    badges = {b["id"] for b in client.get(f"{API}/badges", headers=h).json() if b["earned"]}
    assert {"first_steps", "milestone_1"} <= badges

    an = client.get(f"{API}/me/analytics", headers=h).json()
    assert an["totals"]["milestones_completed"] == 1 and an["heatmap"]

    assert len(client.get(f"{API}/history", headers=h).json()) == len(first["activity_types"])
    assert client.get(f"{API}/me/dashboard", headers=h).json()["next"]["milestone_id"] == cur["milestones"][1]["id"]
    assert client.get(f"{API}/me/plan", headers=h).json()["days"]


def test_placement_high_scorer_skips_ahead(client):
    h = register(client, "lakshmi@example.com")
    assert _place(client, h, choose_correct=True)["level"] == "C1"


def test_daily_game_once_per_day_and_leaderboard(client):
    h = register(client, "game@example.com")
    g = client.get(f"{API}/game/daily", headers=h).json()
    assert "answer" not in g["items"][0]
    r = client.post(f"{API}/game/daily/submit", json={"answers": {}, "time_ms": 5000}, headers=h)
    assert r.status_code == 200
    assert client.post(f"{API}/game/daily/submit", json={"answers": {}, "time_ms": 5000}, headers=h).status_code == 409
    lb = client.get(f"{API}/leaderboard?scope=pair&period=week", headers=h).json()
    assert "entries" in lb


def test_users_cannot_read_each_others_content(client):
    a = register(client, "a@example.com")
    b = register(client, "b@example.com")
    client.post(f"{API}/me/skip-placement", headers=a)
    m = client.get(f"{API}/curriculum", headers=a).json()["milestones"][0]["id"]
    c = client.get(f"{API}/milestones/{m}/activities/lesson", headers=a).json()
    assert client.get(f"{API}/content/{c['id']}", headers=b).status_code == 404
    assert client.post(f"{API}/content/{c['id']}/submit", json={"answers": {}}, headers=b).status_code == 404


def test_community_moderation_and_tutor(client):
    h = register(client, "chat@example.com")
    chans = {c["id"] for c in client.get(f"{API}/community/channels", headers=h).json()}
    assert "te-en-help" in chans and "en-te-help" not in chans
    assert client.post(f"{API}/community/channels/general/messages", json={"content": "call me 9876543210"}, headers=h).status_code == 422
    ok = client.post(f"{API}/community/channels/te-en-help/messages", json={"content": "when do I use a or an?"}, headers=h)
    assert ok.status_code == 201


def test_telugu_learner_pair(client):
    h = register(client, "john@example.com", native="en", target="te")
    client.post(f"{API}/me/skip-placement", headers=h)
    cur = client.get(f"{API}/curriculum", headers=h).json()
    assert cur["lang_pair"] == "en-te"
    c = client.get(f"{API}/milestones/{cur['milestones'][0]['id']}/activities/lesson", headers=h).json()
    assert c["payload"]["examples"]


def test_instant_check_locks_first_answer(client):
    h = register(client, "check@example.com")
    client.post(f"{API}/me/skip-placement", headers=h)
    m = client.get(f"{API}/curriculum", headers=h).json()["milestones"][0]["id"]
    c = client.get(f"{API}/milestones/{m}/activities/quiz", headers=h).json()
    qid = c["payload"]["questions"][0]["id"]
    first = client.post(f"{API}/content/{c['id']}/check", json={"question_id": qid, "answer": "definitely wrong"}, headers=h).json()
    assert first["correct"] is False and first["expected"]
    again = client.post(f"{API}/content/{c['id']}/check", json={"question_id": qid, "answer": first["expected"]}, headers=h).json()
    assert again["correct"] is False, "a second probe must not change the locked answer"
    res = client.post(f"{API}/content/{c['id']}/submit", json={"answers": {qid: first["expected"]}}, headers=h).json()
    assert res["results"][0]["correct"] is False


def test_account_delete(client):
    h = register(client, "bye@example.com")
    assert client.delete(f"{API}/me", headers=h).status_code == 204
    assert client.get(f"{API}/me", headers=h).status_code == 401
