from datetime import UTC, date, datetime, time
from zoneinfo import ZoneInfo

from app.core.config import get_settings


def as_utc(dt: datetime) -> datetime:
    # SQLite drops tzinfo on round-trip; values are always written as UTC.
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt


def today() -> date:
    return datetime.now(ZoneInfo(get_settings().app_timezone)).date()


def day_start_utc(d: date) -> datetime:
    return datetime.combine(d, time.min, tzinfo=ZoneInfo(get_settings().app_timezone)).astimezone(UTC)
