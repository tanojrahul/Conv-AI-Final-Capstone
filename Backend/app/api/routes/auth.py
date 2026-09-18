import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.schemas import CONSENT_KINDS, LoginIn, RegisterIn, TokenOut, UserOut
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models import Consent, User
from app.db.session import get_db

router = APIRouter(prefix="/auth", tags=["auth"])

_failures: dict[str, deque[float]] = defaultdict(deque)
_LOCK_WINDOW_S, _MAX_FAILS = 300, 8


def _locked(email: str) -> bool:
    q, now = _failures[email], time.monotonic()
    while q and now - q[0] > _LOCK_WINDOW_S:
        q.popleft()
    return len(q) >= _MAX_FAILS


@router.post("/register", response_model=TokenOut, status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(
        email=email, password_hash=hash_password(body.password), display_name=body.display_name.strip(),
        native_lang=body.native_lang, target_lang=body.target_lang, ui_lang=body.ui_lang, goals=[], interests=[],
    )
    db.add(user)
    db.flush()
    # Privacy by default: nothing is shared until the learner explicitly opts in.
    for kind in CONSENT_KINDS:
        db.add(Consent(user_id=user.id, kind=kind, granted=False))
    db.commit()
    return TokenOut(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    if _locked(email):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts. Try again in a few minutes.")
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(body.password, user.password_hash):
        _failures[email].append(time.monotonic())
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    _failures.pop(email, None)
    return TokenOut(access_token=create_access_token(user.id), user=UserOut.model_validate(user))
