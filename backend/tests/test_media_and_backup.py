import io
import sqlite3
import zipfile

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def test_media_validation_and_reference_protection(client, admin_headers):
    # Spoofed extension rejected by magic bytes check
    bad_upload = client.post(
        "/api/v1/admin/media/upload",
        headers=admin_headers,
        files={"file": ("evil.png", b"not-a-real-png", "image/png")},
    )
    assert bad_upload.status_code == 422

    # Oversized file (> 1MB in test_env) rejected
    big_upload = client.post(
        "/api/v1/admin/media/upload",
        headers=admin_headers,
        files={"file": ("big.png", b"\x89PNG\r\n\x1a\n" + b"0" * (1024 * 1024 + 10), "image/png")},
    )
    assert big_upload.status_code == 422

    # Valid PNG upload
    ok_upload = client.post(
        "/api/v1/admin/media/upload",
        headers=admin_headers,
        files={"file": ("cover.png", PNG_BYTES, "image/png")},
    )
    assert ok_upload.status_code == 201
    media = ok_upload.json()["data"]
    assert media["url"].startswith("/uploads/")
    assert "\\" not in media["url"]

    # Reference in article blocks deletion unless force=true
    client.post(
        "/api/v1/admin/articles",
        headers=admin_headers,
        json={"title": "With Image", "slug": "with-image", "cover_image": media["url"], "content": "img"},
    )
    blocked_del = client.delete(f"/api/v1/admin/media/{media['id']}", headers=admin_headers)
    assert blocked_del.status_code == 422
    assert blocked_del.json()["data"]["ref_count"] == 1

    forced_del = client.delete(f"/api/v1/admin/media/{media['id']}?force=true", headers=admin_headers)
    assert forced_del.status_code == 200


def test_settings_and_backup_exports(client, admin_headers, tmp_path):
    # Update settings
    set_res = client.put(
        "/api/v1/admin/settings",
        headers=admin_headers,
        json={
            "site_title": "Neon Blog",
            "site_subtitle": "Sub",
            "site_description": "Desc",
            "site_logo": "",
            "site_favicon": "",
            "footer_copyright": "Copyright",
            "icp_number": "",
            "blogger_nickname": "whhyy7335",
            "blogger_avatar": "",
            "blogger_bio": "Bio",
            "social_links": {"github": "https://github.com/whhyy7335", "email": "", "twitter": "", "website": ""},
            "comment_enabled": True,
            "comment_need_audit": False,
            "posts_per_page": 12,
        },
    )
    assert set_res.status_code == 200
    pub_info = client.get("/api/v1/public/site-info").json()["data"]
    assert pub_info["site_title"] == "Neon Blog"

    # Create an article to verify backup content
    client.post(
        "/api/v1/admin/articles",
        headers=admin_headers,
        json={"title": "Backup Test", "slug": "backup-test", "status": "published", "content": "Backup body"},
    )

    # SQLite online backup download
    db_res = client.get("/api/v1/admin/backup/database", headers=admin_headers)
    assert db_res.status_code == 200
    snap_path = tmp_path / "downloaded.db"
    snap_path.write_bytes(db_res.content)
    conn = sqlite3.connect(str(snap_path))
    try:
        titles = [r[0] for r in conn.execute("SELECT title FROM articles").fetchall()]
        assert "Backup Test" in titles
    finally:
        conn.close()

    # Markdown zip export
    zip_res = client.get("/api/v1/admin/backup/markdown", headers=admin_headers)
    assert zip_res.status_code == 200
    with zipfile.ZipFile(io.BytesIO(zip_res.content)) as zf:
        names = zf.namelist()
        assert "backup-test.md" in names
        md_text = zf.read("backup-test.md").decode("utf-8")
        assert 'title: "Backup Test"' in md_text
        assert "Backup body" in md_text


def test_status_and_article_publish_trigger_site_data_deploy(client, admin_headers, tmp_path, monkeypatch):
    import json
    from app.core.config import settings
    from app.services import git_deploy

    temp_site_json = tmp_path / "siteData.json"
    pushed_commits: list[str] = []

    monkeypatch.setattr(settings, "AUTO_GIT_DEPLOY", True)
    monkeypatch.setattr(git_deploy, "SITE_DATA_PATH", temp_site_json)
    monkeypatch.setattr(
        git_deploy,
        "push_site_data_to_git",
        lambda msg: pushed_commits.append(msg) or {"state": "success", "last_message": msg},
    )

    # 1) Updating blogger status writes siteData.json and schedules git push
    st_res = client.put(
        "/api/v1/admin/settings/status",
        headers=admin_headers,
        json={"state": "music", "label": "听歌写作中", "app_name": "Apple Music", "note": "自动部署测试"},
    )
    assert st_res.status_code == 200
    assert temp_site_json.is_file()
    snap1 = json.loads(temp_site_json.read_text(encoding="utf-8"))
    assert snap1["siteInfo"]["blogger_status"]["state"] == "music"
    assert snap1["siteInfo"]["blogger_status"]["label"] == "听歌写作中"
    assert any("听歌写作中" in m for m in pushed_commits)

    # 2) Publishing a new article updates siteData.json and schedules git push
    art_res = client.post(
        "/api/v1/admin/articles",
        headers=admin_headers,
        json={
            "title": "Git Auto Deploy Post",
            "slug": "git-auto-deploy-post",
            "status": "published",
            "content": "Hello auto redeploy!",
        },
    )
    assert art_res.status_code == 201
    snap2 = json.loads(temp_site_json.read_text(encoding="utf-8"))
    assert any(a["slug"] == "git-auto-deploy-post" for a in snap2["articles"])
    assert any("Git Auto Deploy Post" in m for m in pushed_commits)

    # 3) Deploy status endpoint returns status shape
    ds_res = client.get("/api/v1/admin/settings/deploy-status", headers=admin_headers)
    assert ds_res.status_code == 200
    assert ds_res.json()["data"]["auto_git_deploy"] is True
