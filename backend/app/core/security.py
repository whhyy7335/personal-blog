import re
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from app.core.config import settings


def utc_now() -> datetime:
    """Return current timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


def utc_now_iso() -> str:
    """Return current UTC timestamp formatted as ISO-8601 with Z suffix."""
    return utc_now().strftime("%Y-%m-%dT%H:%M:%SZ")


def hash_password(password: str) -> str:
    """Hash a plain password using bcrypt."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plain password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def validate_password_strength(password: str) -> bool:
    """Password must be >= 8 chars and contain both letters and digits."""
    if len(password) < 8:
        return False
    return bool(re.search(r"[A-Za-z]", password) and re.search(r"\d", password))


def create_access_token(subject: str | int, extra_claims: dict[str, Any] | None = None) -> str:
    """Create signed JWT access token."""
    now = utc_now()
    expire = now + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)
    payload: dict[str, Any] = {
        "sub": str(subject),
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate JWT access token."""
    return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])


class SlidingWindowRateLimiter:
    """In-memory sliding window rate limiter and lockout tracker."""

    def __init__(self, max_attempts: int = 5, window_seconds: int = 300, lock_seconds: int = 300):
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self.lock_seconds = lock_seconds
        self._failures: dict[str, deque[float]] = defaultdict(deque)
        self._locked_until: dict[str, float] = {}

    def _prune(self, key: str, now: float) -> None:
        dq = self._failures[key]
        cutoff = now - self.window_seconds
        while dq and dq[0] < cutoff:
            dq.popleft()

    def is_blocked(self, key: str) -> int:
        """Return remaining lock seconds if blocked, else 0."""
        now = time.monotonic()
        locked_until = self._locked_until.get(key)
        if locked_until and locked_until > now:
            return int(locked_until - now) + 1
        if locked_until:
            self._locked_until.pop(key, None)
        return 0

    def record_failure(self, key: str) -> None:
        """Record a failed attempt and trigger lock if threshold reached."""
        now = time.monotonic()
        self._prune(key, now)
        self._failures[key].append(now)
        if len(self._failures[key]) >= self.max_attempts:
            self._locked_until[key] = now + self.lock_seconds
            self._failures[key].clear()

    def reset(self, key: str) -> None:
        """Clear failure history and lock for key on success."""
        self._failures.pop(key, None)
        self._locked_until.pop(key, None)

    def check_and_consume(self, key: str) -> int:
        """Generic rate limiter for comment submissions; returns 0 if allowed else retry seconds."""
        now = time.monotonic()
        self._prune(key, now)
        if len(self._failures[key]) >= self.max_attempts:
            oldest = self._failures[key][0]
            return max(1, int(self.window_seconds - (now - oldest)) + 1)
        self._failures[key].append(now)
        return 0


login_rate_limiter = SlidingWindowRateLimiter(max_attempts=5, window_seconds=300, lock_seconds=300)
comment_rate_limiter = SlidingWindowRateLimiter(max_attempts=5, window_seconds=60, lock_seconds=60)
