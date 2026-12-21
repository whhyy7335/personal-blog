import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings  # noqa: E402
from app.core.deps import get_db  # noqa: E402
from app.core.security import comment_rate_limiter, login_rate_limiter  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import apply_sqlite_pragmas  # noqa: E402
from app.main import app  # noqa: E402
from scripts.init_db import init_database  # noqa: E402


@pytest.fixture()
def test_env(tmp_path, monkeypatch):
    db_file = tmp_path / "test_blog.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(upload_dir))
    monkeypatch.setattr(settings, "MAX_UPLOAD_MB", 1)
    monkeypatch.setattr(settings, "AUTO_GIT_DEPLOY", False)

    login_rate_limiter._failures.clear()
    login_rate_limiter._locked_until.clear()
    comment_rate_limiter._failures.clear()
    comment_rate_limiter._locked_until.clear()

    test_engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    event.listen(test_engine, "connect", apply_sqlite_pragmas)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine, future=True)

    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        init_database(db)
    finally:
        db.close()

    def override_get_db():
        s = TestingSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        yield client, db_file, upload_dir

    app.dependency_overrides.clear()
    test_engine.dispose()


@pytest.fixture()
def client(test_env):
    return test_env[0]


@pytest.fixture()
def admin_headers(client):
    res = client.post(
        "/api/v1/admin/auth/login",
        json={"username": settings.DEFAULT_ADMIN_USERNAME, "password": settings.DEFAULT_ADMIN_PASSWORD},
    )
    assert res.status_code == 200
    token = res.json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}
