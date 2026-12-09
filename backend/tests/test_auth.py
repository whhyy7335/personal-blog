from app.core.config import settings


def test_health_check(client):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["data"]["status"] == "healthy"


def test_unauthenticated_admin_rejected(client):
    res = client.get("/api/v1/admin/auth/me")
    assert res.status_code == 401


def test_login_and_change_password(client):
    res = client.post(
        "/api/v1/admin/auth/login",
        json={"username": settings.DEFAULT_ADMIN_USERNAME, "password": settings.DEFAULT_ADMIN_PASSWORD},
    )
    assert res.status_code == 200
    token = res.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    me_res = client.get("/api/v1/admin/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert "password_hash" not in me_res.json()["data"]

    pwd_res = client.put(
        "/api/v1/admin/auth/password",
        headers=headers,
        json={"old_password": settings.DEFAULT_ADMIN_PASSWORD, "new_password": "NewPass1234"},
    )
    assert pwd_res.status_code == 200

    old_login = client.post(
        "/api/v1/admin/auth/login",
        json={"username": settings.DEFAULT_ADMIN_USERNAME, "password": settings.DEFAULT_ADMIN_PASSWORD},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/admin/auth/login",
        json={"username": settings.DEFAULT_ADMIN_USERNAME, "password": "NewPass1234"},
    )
    assert new_login.status_code == 200


def test_login_rate_limit(client):
    for _ in range(5):
        res = client.post(
            "/api/v1/admin/auth/login",
            json={"username": "admin", "password": "wrong-password"},
        )
        assert res.status_code == 401

    blocked = client.post(
        "/api/v1/admin/auth/login",
        json={"username": "admin", "password": settings.DEFAULT_ADMIN_PASSWORD},
    )
    assert blocked.status_code == 429
